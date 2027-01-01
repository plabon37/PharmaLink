/**
 * Business logic for pharmacy owner operations: storefront formatting, subscription checks,
 * dashboard KPIs, profile/schedule/location updates, delivery slabs, and sales reporting.
 */
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { uploadBufferToCloudinary } from "../../utils/cloudinary";
import { MedicineModel } from "../medicines/medicine.model";
import { OrderModel } from "../orders/order.model";
import { PharmacyApplicationModel } from "../pharmacyApplications/pharmacyApplication.model";
import {
  computeSubscriptionMetrics,
  evaluatePharmacySubscription,
} from "../subscriptions/subscriptionLifecycle.service";
import { UserModel } from "../users/user.model";
import { IPharmacy, PharmacyModel } from "./pharmacy.model";
import { MAX_DELIVERY_RADIUS_KM } from "./deliveryCalculator";
import { computePharmacyOperationalStatus } from "./pharmacyStatus";

/**
 * Backend service: format pharmacy.
 */
function formatPharmacy(pharmacy: IPharmacy) {
  // Compute subscription countdown/expiry metrics and live Open/Closed status
  const subMetrics = computeSubscriptionMetrics(
    pharmacy.subscriptionEndDate,
    pharmacy.subscriptionAdminOverride
  );
  return {
    id: pharmacy._id.toString(),
    name: pharmacy.name,
    ownerName: pharmacy.ownerName,
    email: pharmacy.email,
    phone: pharmacy.phone,
    address: pharmacy.address,
    description: pharmacy.description ?? "",
    logoUrl: pharmacy.logoUrl,
    licenceNumber: pharmacy.licenceNumber,
    location: pharmacy.location ?? null,
    openingTime: pharmacy.openingTime,
    closingTime: pharmacy.closingTime,
    weeklyOffDay: pharmacy.weeklyOffDay ?? "",
    isManuallyClosed: pharmacy.isManuallyClosed,
    isSuspended: pharmacy.isSuspended,
    suspendedReason: pharmacy.suspendedReason ?? null,
    subscription: {
      planKey: pharmacy.subscriptionPlan ?? null,
      planLabel: pharmacy.subscriptionPlanLabel ?? null,
      amount: pharmacy.subscriptionAmount ?? null,
      startDate: pharmacy.subscriptionStartDate
        ? pharmacy.subscriptionStartDate.toISOString()
        : null,
      endDate: pharmacy.subscriptionEndDate
        ? pharmacy.subscriptionEndDate.toISOString()
        : null,
      daysRemaining: subMetrics.daysRemaining,
      isExpired: subMetrics.isExpired,
      isExpiringSoon: subMetrics.isExpiringSoon,
      adminOverride: Boolean(pharmacy.subscriptionAdminOverride),
    },
    operationalStatus: computePharmacyOperationalStatus({
      openingTime: pharmacy.openingTime,
      closingTime: pharmacy.closingTime,
      weeklyOffDay: pharmacy.weeklyOffDay,
      isManuallyClosed: pharmacy.isManuallyClosed,
    }),
    lowStockThreshold: pharmacy.lowStockThreshold,
    expiryAlertDays: pharmacy.expiryAlertDays ?? 30,
    deliverySlabs: pharmacy.deliverySlabs,
  };
}

/**
 * Backend service: find active owned pharmacy.
 */
async function findActiveOwnedPharmacy(
  ownerId: string,
  allowExpiredSubscription = false
): Promise<IPharmacy> {
  const pharmacy = await PharmacyModel.findOne({ ownerId });
  if (!pharmacy) {
    throw new AppError("Pharmacy store record not found.", 404);
  }

  // Re-evaluate subscription state so expired plans are automatically enforced
  await evaluatePharmacySubscription(pharmacy);
  const latest = (await PharmacyModel.findById(pharmacy._id)) || pharmacy;

  if (latest.isSuspended) {
    // Allow read/renewal endpoints to inspect an expired store without bypassing admin suspension
    if (
      latest.suspendedReason === "subscription_expired" &&
      allowExpiredSubscription
    ) {
      return latest;
    }
    throw new AppError(
      latest.suspendedReason === "subscription_expired"
        ? "Your pharmacy subscription has expired. Please renew your subscription to reactivate."
        : "Your pharmacy store is currently suspended by Super Admin.",
      403
    );
  }

  return latest;
}

/**
 * Backend service: get my pharmacy. Used in: pharmacy.controller.ts, pharmacy.routes.ts, page.tsx, page.tsx.
 */
export async function getMyPharmacy(ownerId: string) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId, true);
  return formatPharmacy(pharmacy);
}

/**
 * Backend service: get my pharmacy overview. Used in: pharmacy.controller.ts, pharmacy.routes.ts, page.tsx, pharmacyApi.ts.
 */
export async function getMyPharmacyOverview(ownerId: string) {
  const pharmacy = await getMyPharmacy(ownerId);
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  // Aggregate catalogue, order-status, and today's revenue metrics concurrently
  const [
    totalMedicines,
    lowStockMedicines,
    totalOrders,
    pendingOrders,
    confirmedOrders,
    deliveredOrders,
    cancelledOrders,
    todaysOrders,
    todaysSalesAgg,
  ] = await Promise.all([
    MedicineModel.countDocuments({
      pharmacyId: pharmacy.id,
      isDeleted: false,
    }),
    MedicineModel.countDocuments({
      pharmacyId: pharmacy.id,
      isDeleted: false,
      expiryDate: { $gt: now },
      stockQty: { $lte: pharmacy.lowStockThreshold },
    }),
    OrderModel.countDocuments({ pharmacyId: pharmacy.id }),
    OrderModel.countDocuments({ pharmacyId: pharmacy.id, status: "pending" }),
    OrderModel.countDocuments({ pharmacyId: pharmacy.id, status: "confirmed" }),
    OrderModel.countDocuments({ pharmacyId: pharmacy.id, status: "delivered" }),
    OrderModel.countDocuments({ pharmacyId: pharmacy.id, status: "cancelled" }),
    OrderModel.countDocuments({
      pharmacyId: pharmacy.id,
      status: { $ne: "cancelled" },
      createdAt: { $gte: startOfToday },
    }),
    OrderModel.aggregate<{ total: number }>([
      {
        $match: {
          pharmacyId: new mongoose.Types.ObjectId(pharmacy.id),
          status: { $ne: "cancelled" },
          createdAt: { $gte: startOfToday },
        },
      },
      { $group: { _id: null, total: { $sum: "$grandTotal" } } },
    ]),
  ]);

  return {
    pharmacy,
    stats: {
      totalOrders,
      pendingOrders,
      confirmedOrders,
      deliveredOrders,
      cancelledOrders,
      totalMedicines,
      lowStockMedicines,
      todaysOrders,
      todaysSales: Number((todaysSalesAgg[0]?.total ?? 0).toFixed(2)),
    },
  };
}

// --- Store Profile, Media, Location & Schedule Mutations ---

/**
 * Backend service: update my pharmacy profile. Used in: pharmacy.controller.ts, pharmacy.routes.ts, page.tsx, pharmacyApi.ts.
 */
export async function updateMyPharmacyProfile(
  ownerId: string,
  input: {
    name: string;
    ownerName: string;
    phone: string;
    address: string;
    description: string;
  }
) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId);

  pharmacy.name = input.name;
  pharmacy.ownerName = input.ownerName;
  pharmacy.phone = input.phone;
  pharmacy.address = input.address;
  pharmacy.description = input.description;
  await pharmacy.save();

  // Keep the linked User account's contact name and mobile synchronized
  await UserModel.findByIdAndUpdate(ownerId, {
    name: input.ownerName,
    mobile: input.phone,
  });

  return formatPharmacy(pharmacy);
}

/**
 * Backend service: update my pharmacy logo. Used in: pharmacy.controller.ts, pharmacy.routes.ts, page.tsx, pharmacyApi.ts.
 */
export async function updateMyPharmacyLogo(ownerId: string, buffer: Buffer) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId);

  const uploaded = await uploadBufferToCloudinary(buffer, {
    folder: "pharmalink/pharmacy-logos",
    resourceType: "image",
  });

  pharmacy.logoUrl = uploaded.url;
  await pharmacy.save();

  // Sync updated logo metadata back to the originating PharmacyApplication record
  await PharmacyApplicationModel.findByIdAndUpdate(pharmacy.applicationId, {
    logoUrl: uploaded.url,
    logoPublicId: uploaded.publicId,
  });

  return formatPharmacy(pharmacy);
}

/**
 * Backend service: update my pharmacy location. Used in: pharmacy.controller.ts, pharmacy.routes.ts, page.tsx, pharmacyApi.ts.
 */
export async function updateMyPharmacyLocation(
  ownerId: string,
  input: {
    latitude: number;
    longitude: number;
    address?: string;
  }
) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId);

  // Store coordinates in GeoJSON [longitude, latitude] order for MongoDB 2dsphere index
  pharmacy.location = {
    type: "Point",
    coordinates: [input.longitude, input.latitude],
  };
  if (input.address) {
    pharmacy.address = input.address;
  }
  await pharmacy.save();

  return formatPharmacy(pharmacy);
}

/**
 * Backend service: update my pharmacy schedule. Used in: pharmacy.controller.ts, pharmacy.routes.ts, page.tsx, pharmacyApi.ts.
 */
export async function updateMyPharmacySchedule(
  ownerId: string,
  input: {
    openingTime: string;
    closingTime: string;
    weeklyOffDay: string;
  }
) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId);

  pharmacy.openingTime = input.openingTime;
  pharmacy.closingTime = input.closingTime;
  pharmacy.weeklyOffDay = input.weeklyOffDay;
  await pharmacy.save();

  return formatPharmacy(pharmacy);
}

/**
 * Backend service: update my pharmacy open status. Used in: pharmacy.controller.ts, pharmacy.routes.ts, page.tsx, pharmacyApi.ts.
 */
export async function updateMyPharmacyOpenStatus(
  ownerId: string,
  isManuallyClosed: boolean
) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId);

  pharmacy.isManuallyClosed = isManuallyClosed;
  await pharmacy.save();

  return formatPharmacy(pharmacy);
}

// --- Delivery Slabs, Inventory Alert Settings & Sales Reports ---

/**
 * Backend service: get my pharmacy delivery slabs. Used in: pharmacy.controller.ts, pharmacy.routes.ts.
 */
export async function getMyPharmacyDeliverySlabs(ownerId: string) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId);
  const slabs = [...pharmacy.deliverySlabs].sort(
    (a, b) => a.upperDistanceKm - b.upperDistanceKm
  );

  return {
    maxDeliveryRadiusKm: MAX_DELIVERY_RADIUS_KM,
    hasMapLocation: Boolean(
      pharmacy.location?.coordinates &&
        pharmacy.location.coordinates.length === 2
    ),
    slabs,
  };
}

/**
 * Backend service: update my pharmacy delivery slabs. Used in: pharmacy.controller.ts, pharmacy.routes.ts.
 */
export async function updateMyPharmacyDeliverySlabs(
  ownerId: string,
  slabs: { upperDistanceKm: 1 | 2 | 3 | 4 | 5; chargeAmount: number }[]
) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId);

  // Persist distance slabs in ascending kilometer order
  const sorted = [...slabs].sort(
    (a, b) => a.upperDistanceKm - b.upperDistanceKm
  );
  pharmacy.deliverySlabs = sorted;
  await pharmacy.save();

  return {
    maxDeliveryRadiusKm: MAX_DELIVERY_RADIUS_KM,
    hasMapLocation: Boolean(
      pharmacy.location?.coordinates &&
        pharmacy.location.coordinates.length === 2
    ),
    slabs: sorted,
  };
}

/**
 * Backend service: update my inventory settings. Used in: pharmacy.controller.ts, pharmacy.routes.ts, page.tsx, pharmacyApi.ts.
 */
export async function updateMyInventorySettings(
  ownerId: string,
  input: { lowStockThreshold: number; expiryAlertDays: number }
) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId);
  pharmacy.lowStockThreshold = input.lowStockThreshold;
  pharmacy.expiryAlertDays = input.expiryAlertDays;
  await pharmacy.save();

  return formatPharmacy(pharmacy);
}

/**
 * Backend service: get my pharmacy reports. Used in: pharmacy.controller.ts, pharmacy.routes.ts.
 */
export async function getMyPharmacyReports(ownerId: string) {
  const pharmacy = await findActiveOwnedPharmacy(ownerId);
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // Load non-cancelled orders for revenue breakdown alongside total cancelled count
  const [orders, cancelledOrdersCount] = await Promise.all([
    OrderModel.find({
      pharmacyId: pharmacy._id,
      status: { $ne: "cancelled" },
    }).lean(),
    OrderModel.countDocuments({
      pharmacyId: pharmacy._id,
      status: "cancelled",
    }),
  ]);

  let totalSales = 0;
  let todaysSales = 0;
  let monthlySales = 0;
  let totalDeliveredOrders = 0;
  let deliveryChargeCollection = 0;

  // Accumulate per-medicine quantities and revenue across all active orders
  const medSalesMap = new Map<
    string,
    { name: string; strength: string; quantitySold: number; revenue: number }
  >();

  for (const order of orders) {
    totalSales += order.grandTotal;
    deliveryChargeCollection += order.deliveryCharge;
    if (order.status === "delivered") {
      totalDeliveredOrders += 1;
    }
    if (order.createdAt >= startOfToday) {
      todaysSales += order.grandTotal;
    }
    if (order.createdAt >= startOfMonth) {
      monthlySales += order.grandTotal;
    }

    for (const item of order.items) {
      const key = item.medicineId.toString();
      const existing = medSalesMap.get(key);
      if (existing) {
        existing.quantitySold += item.quantity;
        existing.revenue = Number((existing.revenue + item.lineTotal).toFixed(2));
      } else {
        medSalesMap.set(key, {
          name: item.name,
          strength: item.strength,
          quantitySold: item.quantity,
          revenue: item.lineTotal,
        });
      }
    }
  }

  // Rank medicines by highest generated revenue first
  const medicineWiseSales = Array.from(medSalesMap.values()).sort(
    (a, b) => b.revenue - a.revenue
  );

  return {
    totalSales: Number(totalSales.toFixed(2)),
    todaysSales: Number(todaysSales.toFixed(2)),
    monthlySales: Number(monthlySales.toFixed(2)),
    totalDeliveredOrders,
    cancelledOrders: cancelledOrdersCount,
    deliveryChargeCollection: Number(deliveryChargeCollection.toFixed(2)),
    medicineWiseSales,
  };
}
