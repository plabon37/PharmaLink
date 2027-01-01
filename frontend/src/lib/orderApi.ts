/**
 * Order & payment API client module supporting SSLCommerz demo checkout flows,
 * customer order history/cancellation, and pharmacy order fulfillment actions.
 */
import { apiRequest } from "./api";
import { CheckoutSummaryRequest } from "./checkoutApi";

// ---------------------------------------------------------------------------
// Order & Payment Types
// ---------------------------------------------------------------------------

export type OrderStatus = "pending" | "confirmed" | "delivered" | "cancelled";
export type PaymentMethod = "sslcommerz_demo" | "cod";
export type PaymentChannel = "bkash" | "nagad" | "card";
export type PaymentStatus =
  | "paid"
  | "paid_demo"
  | "pending"
  | "collected"
  | "failed";

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerId: string;
  pharmacyId: string;
  pharmacyName?: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentChannel: PaymentChannel | null;
  paymentAccount: string | null;
  paymentStatus: PaymentStatus;
  transactionId: string;
  paidAt: string | null;
  addressSnapshot: {
    fullName: string;
    mobile: string;
    division: string;
    district: string;
    area: string;
    fullAddress: string;
    houseRoad: string;
    deliveryInstructions?: string;
  };
  prescriptionSnapshot: {
    prescriptionId: string;
    imageUrl: string;
    statusLabel: string;
    detectedDoctorName: string | null;
  } | null;
  items: {
    medicineId: string;
    name: string;
    genericName: string;
    strength: string;
    imageUrl: string;
    unitPrice: number;
    quantity: number;
    prescriptionRequired: boolean;
    lineTotal: number;
  }[];
  subtotal: number;
  distanceKm: number;
  deliveryCharge: number;
  grandTotal: number;
  cancelledBy: "customer" | "pharmacy" | null;
  confirmedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Customer Payment & Order Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: init ssl commerz demo. Used in: order.controller.ts, order.routes.ts, order.service.ts, page.tsx.
 */
export function initSslCommerzDemo(
  payload: CheckoutSummaryRequest & { idempotencyKey: string }
) {
  return apiRequest<{
    session: {
      transactionId: string;
      gatewayMode: string;
      amount: number;
      currency: string;
      pharmacyName: string;
    };
  }>("/orders/sslcommerz/init", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Frontend API / client helper: complete ssl commerz demo. Used in: order.controller.ts, order.routes.ts, order.service.ts, page.tsx.
 */
export function completeSslCommerzDemo(
  payload: CheckoutSummaryRequest & {
    transactionId: string;
    paymentChannel: PaymentChannel;
    paymentAccount: string;
  }
) {
  return apiRequest<{ order: OrderRecord }>("/orders/sslcommerz/complete", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Frontend API / client helper: list my orders. Used in: page.tsx.
 */
export function listMyOrders() {
  return apiRequest<{ orders: OrderRecord[] }>("/orders/me", {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: cancel my order. Used in: page.tsx.
 */
export function cancelMyOrder(orderId: string) {
  return apiRequest<{ order: OrderRecord }>(`/orders/${orderId}/cancel`, {
    method: "PATCH",
  });
}

// ---------------------------------------------------------------------------
// Pharmacy Order Management Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: list pharmacy orders. Used in: order.controller.ts, order.service.ts, order.validation.ts, pharmacy.routes.ts.
 */
export function listPharmacyOrders(
  status: "all" | OrderStatus = "all",
  page = 1,
  limit = 20
) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });
  return apiRequest<{
    items: OrderRecord[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>(`/pharmacy/me/orders?${params.toString()}`, {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: accept pharmacy order. Used in: order.controller.ts, order.service.ts, pharmacy.routes.ts, page.tsx.
 */
export function acceptPharmacyOrder(orderId: string) {
  return apiRequest<{ order: OrderRecord }>(
    `/pharmacy/me/orders/${orderId}/accept`,
    { method: "PATCH" }
  );
}

/**
 * Frontend API / client helper: cancel pharmacy order. Used in: order.controller.ts, order.service.ts, pharmacy.routes.ts, page.tsx.
 */
export function cancelPharmacyOrder(orderId: string) {
  return apiRequest<{ order: OrderRecord }>(
    `/pharmacy/me/orders/${orderId}/cancel`,
    { method: "PATCH" }
  );
}

/**
 * Frontend API / client helper: deliver pharmacy order. Used in: order.controller.ts, pharmacy.routes.ts, page.tsx.
 */
export function deliverPharmacyOrder(orderId: string) {
  return apiRequest<{ order: OrderRecord }>(
    `/pharmacy/me/orders/${orderId}/deliver`,
    { method: "PATCH" }
  );
}
