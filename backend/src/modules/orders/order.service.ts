/**
 * Order lifecycle service handling checkout order creation, SSLCommerz demo payments,
 * customer/pharmacy order queries, cancellations with stock restoration, and delivery completion.
 */
import crypto from "crypto";
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { CartModel } from "../cart/cart.model";
import {
  CheckoutSummaryInput,
  computeCheckoutSummary,
} from "../checkout/checkout.service";
import { MedicineModel } from "../medicines/medicine.model";
import { createAndEmitNotification } from "../notifications/notification.service";
import { PharmacyModel } from "../pharmacies/pharmacy.model";
import { PrescriptionModel } from "../prescriptions/prescription.model";
import {
  IOrder,
  OrderModel,
  PaymentChannel,
  PaymentMethod,
  PaymentStatus,
} from "./order.model";

/**
 * Backend service: generate order number.
 */
function generateOrderNumber(): string {
  // Format: PL-YYYYMMDD-XXXXXX using 3 cryptographically random bytes
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PL-${datePart}-${randPart}`;
}

/**
 * Backend service: format order.
 */
export function formatOrder(order: IOrder, pharmacyName?: string) {
  // Normalize Mongoose Order document and nested snapshots into a client-safe DTO
  return {
    id: order._id.toString(),
    orderNumber: order.orderNumber,
    customerId: order.customerId.toString(),
    pharmacyId: order.pharmacyId.toString(),
    ...(pharmacyName ? { pharmacyName } : {}),
    status: order.status,
    paymentMethod: order.paymentMethod,
    paymentChannel: order.paymentChannel ?? null,
    paymentAccount: order.paymentAccount ?? null,
    paymentStatus: order.paymentStatus,
    transactionId: order.transactionId,
    paidAt: order.paidAt ? order.paidAt.toISOString() : null,
    addressSnapshot: order.addressSnapshot,
    prescriptionSnapshot: order.prescriptionSnapshot
      ? {
          prescriptionId:
            order.prescriptionSnapshot.prescriptionId.toString(),
          imageUrl: order.prescriptionSnapshot.imageUrl,
          statusLabel: order.prescriptionSnapshot.statusLabel,
          detectedDoctorName:
            order.prescriptionSnapshot.detectedDoctorName ?? null,
        }
      : null,
    items: order.items.map((item) => ({
      medicineId: item.medicineId.toString(),
      name: item.name,
      genericName: item.genericName,
      strength: item.strength,
      imageUrl: item.imageUrl,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      prescriptionRequired: item.prescriptionRequired,
      lineTotal: item.lineTotal,
    })),
    subtotal: order.subtotal,
    distanceKm: order.distanceKm,
    deliveryCharge: order.deliveryCharge,
    grandTotal: order.grandTotal,
    cancelledBy: order.cancelledBy ?? null,
    confirmedAt: order.confirmedAt ? order.confirmedAt.toISOString() : null,
    deliveredAt: order.deliveredAt ? order.deliveredAt.toISOString() : null,
    cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    createdAt: order.createdAt.toISOString(),
  };
}

/**
 * Backend service: create order from checkout.
 */
async function createOrderFromCheckout(
  customerId: string,
  checkoutInput: CheckoutSummaryInput,
  paymentMethod: PaymentMethod,
  paymentStatus: PaymentStatus,
  transactionId: string,
  paymentDetails?: {
    paymentChannel?: PaymentChannel;
    paymentAccount?: string;
    paidAt?: Date;
  }
) {
  // Idempotency check: prevent duplicate orders for the same transactionId
  const existing = await OrderModel.findOne({ transactionId });
  if (existing) {
    const pharm = await PharmacyModel.findById(existing.pharmacyId)
      .select("name")
      .lean();
    return formatOrder(existing, pharm?.name);
  }

  // Recompute authoritative checkout totals, radius serviceability, and prescription checks
  const summary = await computeCheckoutSummary(customerId, checkoutInput);

  if (!summary.address) {
    throw new AppError("Delivery address is required.", 400);
  }
  if (!summary.serviceable || summary.distanceKm === null || summary.deliveryCharge === null) {
    throw new AppError(summary.deliveryMessage, 400);
  }
  if (summary.requiresPrescription && !summary.prescriptionValid) {
    throw new AppError(
      summary.prescriptionError ||
        "An Auto Approved prescription containing the required medicine(s) is required for this order.",
      400
    );
  }

  // Capture immutable prescription snapshot when a prescription is attached
  let prescriptionSnapshot;
  if (summary.selectedPrescription) {
    const rx = await PrescriptionModel.findById(
      summary.selectedPrescription.id
    ).lean();
    if (rx) {
      prescriptionSnapshot = {
        prescriptionId: rx._id,
        imageUrl: rx.imageUrl,
        statusLabel: rx.statusLabel,
        detectedDoctorName: rx.detectedDoctorName,
      };
    }
  }

  // Stock is already reserved when items are added/updated in the cart
  const order = await OrderModel.create({
      orderNumber: generateOrderNumber(),
      customerId: new mongoose.Types.ObjectId(customerId),
      pharmacyId: new mongoose.Types.ObjectId(summary.pharmacy.id),
      status: "pending",
      paymentMethod,
      paymentChannel: paymentDetails?.paymentChannel,
      paymentAccount: paymentDetails?.paymentAccount,
      paymentStatus,
      transactionId,
      paidAt: paymentDetails?.paidAt,
      addressSnapshot: {
        fullName: summary.address.fullName as string,
        mobile: summary.address.mobile as string,
        division: summary.address.division as string,
        district: summary.address.district as string,
        area: summary.address.area as string,
        fullAddress: summary.address.fullAddress as string,
        houseRoad: summary.address.houseRoad as string,
        deliveryInstructions: summary.address.deliveryInstructions as
          | string
          | undefined,
      },
      prescriptionSnapshot,
      items: summary.items.map((i) => ({
        medicineId: new mongoose.Types.ObjectId(i.medicineId),
        name: i.name,
        genericName: i.genericName,
        strength: i.strength,
        imageUrl: i.imageUrl,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        prescriptionRequired: i.prescriptionRequired,
        lineTotal: i.lineTotal,
      })),
      subtotal: summary.subtotal,
      distanceKm: summary.distanceKm,
      deliveryCharge: summary.deliveryCharge,
      grandTotal: summary.grandTotal,
      stockDeducted: true,
      stockRestored: false,
    });

    // Clear customer cart after order creation
    await CartModel.updateOne(
      { customerId },
      { $set: { items: [] }, $unset: { pharmacyId: "" } }
    );

    // Fire-and-forget real-time notification to the pharmacy owner
    const pharmacyOwner = await PharmacyModel.findById(summary.pharmacy.id)
      .select("ownerId")
      .lean();
    if (pharmacyOwner) {
      void createAndEmitNotification({
        recipientId: pharmacyOwner.ownerId.toString(),
        type: "new_order",
        title: `New Order ${order.orderNumber}`,
        message: `${order.addressSnapshot.fullName} placed a ৳${order.grandTotal} order.`,
        relatedEntityId: order._id.toString(),
      }).catch(() => {});
    }

    return formatOrder(order, summary.pharmacy.name);
}

// --- SSLCommerz Demo Payment & Customer Order Actions ---

/**
 * Backend service: init ssl commerz demo payment. Used in: order.controller.ts.
 */
export async function initSslCommerzDemoPayment(
  customerId: string,
  checkoutInput: CheckoutSummaryInput,
  idempotencyKey: string
) {
  // Validate address, delivery radius, and prescription rules before issuing a demo session
  const summary = await computeCheckoutSummary(customerId, checkoutInput);
  if (!summary.readyForPayment) {
    throw new AppError(
      summary.prescriptionError ||
        "Please complete delivery address, 5 km check, and required prescription before payment.",
      400
    );
  }

  return {
    transactionId: `SSLC-DEMO-${idempotencyKey}`,
    gatewayMode: "sslcommerz_sandbox_demo",
    amount: summary.grandTotal,
    currency: "BDT",
    pharmacyName: summary.pharmacy.name,
  };
}

/**
 * Backend service: complete ssl commerz demo payment. Used in: order.controller.ts.
 */
export async function completeSslCommerzDemoPayment(
  customerId: string,
  checkoutInput: CheckoutSummaryInput,
  transactionId: string,
  paymentChannel: PaymentChannel,
  paymentAccount: string
) {
  // Delegate to shared order creation with paid SSLCommerz demo metadata
  return createOrderFromCheckout(
    customerId,
    checkoutInput,
    "sslcommerz_demo",
    "paid",
    transactionId,
    {
      paymentChannel,
      paymentAccount,
      paidAt: new Date(),
    }
  );
}

/**
 * Backend service: list customer orders. Used in: order.controller.ts, order.routes.ts.
 */
export async function listCustomerOrders(customerId: string) {
  const orders = await OrderModel.find({ customerId })
    .sort({ createdAt: -1 })
    .limit(50);

  // Batch-fetch pharmacy names in one query to avoid N+1 lookups
  const pharmIds = Array.from(
    new Set(orders.map((o) => o.pharmacyId.toString()))
  );
  const pharmacies = await PharmacyModel.find({ _id: { $in: pharmIds } })
    .select("name")
    .lean();
  const pharmMap = new Map(
    pharmacies.map((p) => [p._id.toString(), p.name])
  );

  return orders.map((o) =>
    formatOrder(o, pharmMap.get(o.pharmacyId.toString()))
  );
}

/**
 * Backend service: cancel order as customer. Used in: order.controller.ts.
 */
export async function cancelOrderAsCustomer(
  customerId: string,
  orderId: string
) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError("Invalid order ID.", 400);
  }

  // Atomic guard: only Pending orders with stockRestored=false can be cancelled
  const order = await OrderModel.findOneAndUpdate(
    {
      _id: orderId,
      customerId,
      status: "pending",
      stockRestored: false,
    },
    {
      $set: {
        status: "cancelled",
        stockRestored: true,
        cancelledBy: "customer",
        cancelledAt: new Date(),
      },
    },
    { new: true }
  );

  if (!order) {
    const existing = await OrderModel.findOne({ _id: orderId, customerId });
    if (!existing) {
      throw new AppError("Order not found.", 404);
    }
    throw new AppError(
      `Only Pending orders can be cancelled. Current status: ${existing.status}.`,
      400
    );
  }

  // Restore stock exactly once
  for (const item of order.items) {
    await MedicineModel.updateOne(
      { _id: item.medicineId },
      { $inc: { stockQty: item.quantity } }
    );
  }

  const pharm = await PharmacyModel.findById(order.pharmacyId)
    .select("name")
    .lean();
  return formatOrder(order, pharm?.name);
}

// --- Pharmacy Owner Order Fulfillment Actions ---

/**
 * Backend service: list pharmacy orders. Used in: order.controller.ts, order.validation.ts, pharmacy.routes.ts, page.tsx.
 */
export async function listPharmacyOrders(
  ownerId: string,
  query: {
    status: "all" | "pending" | "confirmed" | "delivered" | "cancelled";
    page: number;
    limit: number;
  }
) {
  const pharmacy = await PharmacyModel.findOne({ ownerId }).lean();
  if (!pharmacy) {
    throw new AppError("Pharmacy store record not found.", 404);
  }
  if (pharmacy.isSuspended) {
    throw new AppError("Pharmacy is suspended.", 403);
  }

  // Build optional status filter for the pharmacy's order queue
  const filter: Record<string, unknown> = { pharmacyId: pharmacy._id };
  if (query.status !== "all") {
    filter.status = query.status;
  }

  const skip = (query.page - 1) * query.limit;
  const [orders, total] = await Promise.all([
    OrderModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit),
    OrderModel.countDocuments(filter),
  ]);

  return {
    items: orders.map((o) => formatOrder(o, pharmacy.name)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

/**
 * Backend service: accept pharmacy order. Used in: order.controller.ts, pharmacy.routes.ts, page.tsx, orderApi.ts.
 */
export async function acceptPharmacyOrder(ownerId: string, orderId: string) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError("Invalid order ID.", 400);
  }
  const pharmacy = await PharmacyModel.findOne({ ownerId }).lean();
  if (!pharmacy) throw new AppError("Pharmacy not found.", 404);

  // Atomically confirm only if the order still belongs to this pharmacy and is Pending
  const order = await OrderModel.findOneAndUpdate(
    { _id: orderId, pharmacyId: pharmacy._id, status: "pending" },
    { $set: { status: "confirmed", confirmedAt: new Date() } },
    { new: true }
  );

  if (!order) {
    throw new AppError(
      "Order not found or is no longer in Pending status.",
      400
    );
  }

  // Notify customer asynchronously that the pharmacy accepted their order
  void createAndEmitNotification({
    recipientId: order.customerId.toString(),
    type: "order_confirmed",
    title: `Order ${order.orderNumber} Confirmed`,
    message: `${pharmacy.name} accepted your order.`,
    relatedEntityId: order._id.toString(),
  }).catch(() => {});

  return formatOrder(order, pharmacy.name);
}

/**
 * Backend service: cancel pharmacy order. Used in: order.controller.ts, pharmacy.routes.ts, page.tsx, orderApi.ts.
 */
export async function cancelPharmacyOrder(ownerId: string, orderId: string) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError("Invalid order ID.", 400);
  }
  const pharmacy = await PharmacyModel.findOne({ ownerId }).lean();
  if (!pharmacy) throw new AppError("Pharmacy not found.", 404);

  // Atomic guard ensures stock is restored only once and confirmed orders cannot be cancelled
  const order = await OrderModel.findOneAndUpdate(
    {
      _id: orderId,
      pharmacyId: pharmacy._id,
      status: "pending",
      stockRestored: false,
    },
    {
      $set: {
        status: "cancelled",
        stockRestored: true,
        cancelledBy: "pharmacy",
        cancelledAt: new Date(),
      },
    },
    { new: true }
  );

  if (!order) {
    throw new AppError(
      "Order not found or cannot be cancelled once Confirmed.",
      400
    );
  }

  // Return reserved item quantities back to the pharmacy's medicine inventory
  for (const item of order.items) {
    await MedicineModel.updateOne(
      { _id: item.medicineId },
      { $inc: { stockQty: item.quantity } }
    );
  }

  return formatOrder(order, pharmacy.name);
}

/**
 * Backend service: mark pharmacy order delivered. Used in: order.controller.ts.
 */
export async function markPharmacyOrderDelivered(
  ownerId: string,
  orderId: string
) {
  if (!mongoose.Types.ObjectId.isValid(orderId)) {
    throw new AppError("Invalid order ID.", 400);
  }
  const pharmacy = await PharmacyModel.findOne({ ownerId }).lean();
  if (!pharmacy) throw new AppError("Pharmacy not found.", 404);

  const existing = await OrderModel.findOne({
    _id: orderId,
    pharmacyId: pharmacy._id,
  });

  if (!existing) {
    throw new AppError("Order not found.", 404);
  }
  if (existing.status !== "confirmed") {
    throw new AppError(
      "Only Confirmed orders can be marked as Delivered.",
      400
    );
  }

  // Mark order delivered and settle cash-on-delivery payment status
  existing.status = "delivered";
  existing.deliveredAt = new Date();
  if (existing.paymentMethod === "cod") {
    existing.paymentStatus = "collected";
  }
  await existing.save();

  // Notify customer asynchronously of successful delivery
  void createAndEmitNotification({
    recipientId: existing.customerId.toString(),
    type: "order_delivered",
    title: `Order ${existing.orderNumber} Delivered`,
    message: `${pharmacy.name} marked your order as Delivered.`,
    relatedEntityId: existing._id.toString(),
  }).catch(() => {});

  return formatOrder(existing, pharmacy.name);
}
