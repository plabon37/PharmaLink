/**
 * Discovery domain service for geolocation-based pharmacy lookup, storefront detail formatting,
 * and searchable public medicine catalog queries.
 */
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { MedicineModel } from "../medicines/medicine.model";
import {
  MAX_DELIVERY_RADIUS_KM,
  calculateDeliveryForDistance,
  calculateHaversineDistanceKm,
} from "../pharmacies/deliveryCalculator";
import { PharmacyModel } from "../pharmacies/pharmacy.model";
import { computePharmacyOperationalStatus } from "../pharmacies/pharmacyStatus";

/**
 * Backend service: find nearby pharmacies. Used in: discovery.controller.ts.
 */
export async function findNearbyPharmacies(lat: number, lng: number) {
  // Fetch all approved, unsuspended pharmacies that have stored map coordinates.
  const pharmacies = await PharmacyModel.find({
    approvalStatus: "approved",
    isSuspended: false,
    "location.coordinates.0": { $exists: true },
    "location.coordinates.1": { $exists: true },
  }).lean();

  const now = new Date();

  // Filter pharmacies within MAX_DELIVERY_RADIUS_KM, compute delivery fees & status, and sort nearest first.
  const nearby = pharmacies
    .map((pharmacy) => {
      const coords = pharmacy.location?.coordinates;
      if (!coords || coords.length !== 2) return null;

      const [pharmLng, pharmLat] = coords;
      const distanceKm = calculateHaversineDistanceKm(
        lat,
        lng,
        pharmLat,
        pharmLng
      );

      if (distanceKm > MAX_DELIVERY_RADIUS_KM) {
        return null;
      }

      const delivery = calculateDeliveryForDistance(
        distanceKm,
        pharmacy.deliverySlabs
      );
      const operationalStatus = computePharmacyOperationalStatus(
        {
          openingTime: pharmacy.openingTime,
          closingTime: pharmacy.closingTime,
          weeklyOffDay: pharmacy.weeklyOffDay,
          isManuallyClosed: pharmacy.isManuallyClosed,
        },
        now
      );

      return {
        id: pharmacy._id.toString(),
        name: pharmacy.name,
        logoUrl: pharmacy.logoUrl,
        address: pharmacy.address,
        phone: pharmacy.phone,
        distanceKm,
        operationalStatus,
        openingTime: pharmacy.openingTime,
        closingTime: pharmacy.closingTime,
        weeklyOffDay: pharmacy.weeklyOffDay ?? "",
        deliveryCharge: delivery.deliveryCharge,
        deliveryAvailable: delivery.serviceable,
        latitude: pharmLat,
        longitude: pharmLng,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  return {
    radiusKm: MAX_DELIVERY_RADIUS_KM,
    count: nearby.length,
    pharmacies: nearby,
  };
}

/**
 * Backend service: get public pharmacy details. Used in: discovery.controller.ts, discovery.routes.ts, page.tsx, discoveryApi.ts.
 */
export async function getPublicPharmacyDetails(
  pharmacyId: string,
  coords?: { lat?: number; lng?: number }
) {
  if (!mongoose.Types.ObjectId.isValid(pharmacyId)) {
    throw new AppError("Invalid pharmacy ID.", 400);
  }

  const pharmacy = await PharmacyModel.findOne({
    _id: pharmacyId,
    approvalStatus: "approved",
    isSuspended: false,
  }).lean();

  if (!pharmacy) {
    throw new AppError("Pharmacy not found or unavailable.", 404);
  }

  const operationalStatus = computePharmacyOperationalStatus({
    openingTime: pharmacy.openingTime,
    closingTime: pharmacy.closingTime,
    weeklyOffDay: pharmacy.weeklyOffDay,
    isManuallyClosed: pharmacy.isManuallyClosed,
  });

  // Compute distance and estimated delivery fee if the shopper shared coordinates.
  let distanceKm: number | null = null;
  let deliveryCharge: number | null = null;
  let withinServiceRadius = true;

  if (
    coords?.lat !== undefined &&
    coords?.lng !== undefined &&
    pharmacy.location?.coordinates?.length === 2
  ) {
    const [pharmLng, pharmLat] = pharmacy.location.coordinates;
    distanceKm = calculateHaversineDistanceKm(
      coords.lat,
      coords.lng,
      pharmLat,
      pharmLng
    );
    const calc = calculateDeliveryForDistance(
      distanceKm,
      pharmacy.deliverySlabs
    );
    withinServiceRadius = calc.serviceable;
    deliveryCharge = calc.deliveryCharge;
  }

  // Sort delivery slabs ascending by upper distance threshold for display.
  const sortedSlabs = [...pharmacy.deliverySlabs].sort(
    (a, b) => a.upperDistanceKm - b.upperDistanceKm
  );

  return {
    id: pharmacy._id.toString(),
    name: pharmacy.name,
    logoUrl: pharmacy.logoUrl,
    address: pharmacy.address,
    phone: pharmacy.phone,
    description: pharmacy.description ?? "",
    openingTime: pharmacy.openingTime,
    closingTime: pharmacy.closingTime,
    weeklyOffDay: pharmacy.weeklyOffDay ?? "",
    operationalStatus,
    distanceKm,
    deliveryCharge,
    withinServiceRadius,
    maxDeliveryRadiusKm: MAX_DELIVERY_RADIUS_KM,
    deliverySlabs: sortedSlabs,
  };
}

/**
 * Backend service: get public pharmacy medicines. Used in: discovery.controller.ts, discovery.routes.ts, page.tsx, discoveryApi.ts.
 */
export async function getPublicPharmacyMedicines(
  pharmacyId: string,
  query: { search: string; page: number; limit: number }
) {
  if (!mongoose.Types.ObjectId.isValid(pharmacyId)) {
    throw new AppError("Invalid pharmacy ID.", 400);
  }

  // Confirm the pharmacy exists and is publicly active before querying its inventory.
  const pharmacy = await PharmacyModel.findOne({
    _id: pharmacyId,
    approvalStatus: "approved",
    isSuspended: false,
  })
    .select("_id")
    .lean();

  if (!pharmacy) {
    throw new AppError("Pharmacy not found or unavailable.", 404);
  }

  const now = new Date();
  const skip = (query.page - 1) * query.limit;

  // SRS 4.9.3: Expired and deleted medicines are hidden from customers
  const filter: Record<string, unknown> = {
    pharmacyId: pharmacy._id,
    isDeleted: false,
    expiryDate: { $gt: now },
  };

  // Apply case-insensitive regex search across brand name and generic name when provided.
  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { genericName: { $regex: escaped, $options: "i" } },
    ];
  }

  // Fetch paginated medicine list and total count in parallel.
  const [docs, total] = await Promise.all([
    MedicineModel.find(filter)
      .sort({ stockQty: -1, name: 1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    MedicineModel.countDocuments(filter),
  ]);

  const items = docs.map((m) => ({
    id: m._id.toString(),
    pharmacyId: m.pharmacyId.toString(),
    name: m.name,
    genericName: m.genericName,
    strength: m.strength,
    imageUrl: m.imageUrl,
    price: m.price,
    stockQty: m.stockQty,
    availabilityStatus: m.stockQty > 0 ? "Available" : "Out of Stock",
    prescriptionRequired: m.prescriptionRequired,
    manufacturer: m.manufacturer,
  }));

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}
