/**
 * Checkout API client module for computing live order totals, delivery radius
 * eligibility, delivery fees, and prescription validation before payment.
 */
import { apiRequest } from "./api";

// ---------------------------------------------------------------------------
// Checkout Summary Types
// ---------------------------------------------------------------------------

export interface CheckoutSummaryItem {
  medicineId: string;
  name: string;
  genericName: string;
  strength: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  prescriptionRequired: boolean;
  lineTotal: number;
}

export interface CheckoutSummary {
  pharmacy: {
    id: string;
    name: string;
    logoUrl: string;
    address: string;
    operationalStatus: {
      isOpen: boolean;
      label: "Open" | "Closed";
      reason: string;
    };
  };
  items: CheckoutSummaryItem[];
  address: {
    id?: string;
    fullName: string;
    mobile: string;
    division: string;
    district: string;
    area: string;
    fullAddress: string;
    houseRoad: string;
    deliveryInstructions?: string;
  } | null;
  distanceKm: number | null;
  deliveryCharge: number | null;
  serviceable: boolean;
  deliveryMessage: string;
  maxDeliveryRadiusKm: number;
  requiresPrescription: boolean;
  prescriptionValid: boolean;
  prescriptionError?: string | null;
  missingPrescriptionMedicines?: string[];
  selectedPrescription: {
    id: string;
    statusLabel: string;
    detectedDoctorName: string | null;
  } | null;
  subtotal: number;
  grandTotal: number;
  readyForPayment: boolean;
}

export interface CheckoutSummaryRequest {
  addressId?: string;
  newAddress?: {
    fullName: string;
    mobile: string;
    division: string;
    district: string;
    area: string;
    fullAddress: string;
    houseRoad: string;
    deliveryInstructions?: string;
    latitude: number;
    longitude: number;
  };
  latitude?: number;
  longitude?: number;
  prescriptionId?: string;
}

// ---------------------------------------------------------------------------
// Checkout Summary Endpoint
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: get checkout summary. Used in: page.tsx.
 */
export function getCheckoutSummary(payload: CheckoutSummaryRequest) {
  return apiRequest<{ summary: CheckoutSummary }>("/checkout/summary", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
