/**
 * Pharmacy owner portal API client module covering authentication, profile/logo/location
 * management, operating hours, delivery distance slabs, inventory alert thresholds,
 * and subscription renewals.
 */
import { apiRequest } from "./api";
import { AuthUser } from "./authApi";
import { PaymentChannel } from "./orderApi";
import {
  SubscriptionPlanItem,
  SubscriptionPlanKey,
} from "./pharmacyApplicationApi";

// ---------------------------------------------------------------------------
// Pharmacy Profile & Overview Types
// ---------------------------------------------------------------------------

export interface PharmacySubscriptionInfo {
  planKey: SubscriptionPlanKey | null;
  planLabel: string | null;
  amount: number | null;
  startDate: string | null;
  endDate: string | null;
  daysRemaining: number | null;
  isExpired: boolean;
  isExpiringSoon: boolean;
  adminOverride: boolean;
}

export interface PharmacyOperationalStatus {
  isOpen: boolean;
  label: "Open" | "Closed";
  reason: string;
}

export interface PharmacyProfile {
  id: string;
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  description: string;
  logoUrl: string;
  licenceNumber: string;
  location: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  } | null;
  openingTime: string;
  closingTime: string;
  weeklyOffDay: string;
  isManuallyClosed: boolean;
  isSuspended?: boolean;
  suspendedReason?: "admin" | "subscription_expired" | null;
  subscription?: PharmacySubscriptionInfo;
  operationalStatus: PharmacyOperationalStatus;
  lowStockThreshold: number;
  expiryAlertDays: number;
  deliverySlabs: {
    upperDistanceKm: 1 | 2 | 3 | 4 | 5;
    chargeAmount: number;
  }[];
}

export interface PharmacyOverviewStats {
  totalOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  totalMedicines: number;
  lowStockMedicines: number;
  todaysOrders: number;
  todaysSales: number;
}

/**
 * Frontend API / client helper: pharmacy login. Used in: auth.controller.ts, auth.routes.ts, auth.validation.ts, page.tsx.
 */
export function pharmacyLogin(email: string, password: string) {
  return apiRequest<{
    user: AuthUser;
    pharmacy: {
      id: string;
      name: string;
      logoUrl: string;
      address: string;
      phone: string;
      isManuallyClosed: boolean;
    };
  }>("/auth/pharmacy/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

/**
 * Frontend API / client helper: get my pharmacy. Used in: pharmacy.controller.ts, pharmacy.routes.ts, pharmacy.service.ts, page.tsx.
 */
export function getMyPharmacy() {
  return apiRequest<{ user: AuthUser; pharmacy: PharmacyProfile }>(
    "/pharmacy/me",
    { method: "GET" }
  );
}

/**
 * Frontend API / client helper: get my pharmacy overview. Used in: pharmacy.controller.ts, pharmacy.routes.ts, pharmacy.service.ts, page.tsx.
 */
export function getMyPharmacyOverview() {
  return apiRequest<{
    pharmacy: PharmacyProfile;
    stats: PharmacyOverviewStats;
  }>("/pharmacy/me/overview", {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: update my pharmacy profile. Used in: pharmacy.controller.ts, pharmacy.routes.ts, pharmacy.service.ts, page.tsx.
 */
export function updateMyPharmacyProfile(payload: {
  name: string;
  ownerName: string;
  phone: string;
  address: string;
  description: string;
}) {
  return apiRequest<{ pharmacy: PharmacyProfile }>("/pharmacy/me/profile", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/**
 * Frontend API / client helper: update my pharmacy logo. Used in: pharmacy.controller.ts, pharmacy.routes.ts, pharmacy.service.ts, page.tsx.
 */
export function updateMyPharmacyLogo(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest<{ pharmacy: PharmacyProfile }>("/pharmacy/me/logo", {
    method: "POST",
    body: formData,
  });
}

/**
 * Frontend API / client helper: update my pharmacy location. Used in: pharmacy.controller.ts, pharmacy.routes.ts, pharmacy.service.ts, page.tsx.
 */
export function updateMyPharmacyLocation(payload: {
  latitude: number;
  longitude: number;
  address?: string;
}) {
  return apiRequest<{ pharmacy: PharmacyProfile }>("/pharmacy/me/location", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/**
 * Frontend API / client helper: update my pharmacy schedule. Used in: pharmacy.controller.ts, pharmacy.routes.ts, pharmacy.service.ts, page.tsx.
 */
export function updateMyPharmacySchedule(payload: {
  openingTime: string;
  closingTime: string;
  weeklyOffDay: string;
}) {
  return apiRequest<{ pharmacy: PharmacyProfile }>("/pharmacy/me/schedule", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/**
 * Frontend API / client helper: update my pharmacy open status. Used in: pharmacy.controller.ts, pharmacy.routes.ts, pharmacy.service.ts, page.tsx.
 */
export function updateMyPharmacyOpenStatus(isManuallyClosed: boolean) {
  return apiRequest<{ pharmacy: PharmacyProfile }>(
    "/pharmacy/me/open-status",
    {
      method: "PATCH",
      body: JSON.stringify({ isManuallyClosed }),
    }
  );
}

export interface DeliverySlabItem {
  upperDistanceKm: 1 | 2 | 3 | 4 | 5;
  chargeAmount: number;
}

export interface DeliverySlabsResponse {
  maxDeliveryRadiusKm: number;
  hasMapLocation: boolean;
  slabs: DeliverySlabItem[];
}

/**
 * Frontend API / client helper: get my delivery slabs. Used in: page.tsx.
 */
export function getMyDeliverySlabs() {
  return apiRequest<DeliverySlabsResponse>("/pharmacy/me/delivery-slabs", {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: update my delivery slabs. Used in: page.tsx.
 */
export function updateMyDeliverySlabs(slabs: DeliverySlabItem[]) {
  return apiRequest<DeliverySlabsResponse>("/pharmacy/me/delivery-slabs", {
    method: "PATCH",
    body: JSON.stringify({ slabs }),
  });
}

/**
 * Frontend API / client helper: update my inventory settings. Used in: pharmacy.controller.ts, pharmacy.routes.ts, pharmacy.service.ts, page.tsx.
 */
export function updateMyInventorySettings(payload: {
  lowStockThreshold: number;
  expiryAlertDays: number;
}) {
  return apiRequest<{ pharmacy: PharmacyProfile }>(
    "/pharmacy/me/inventory-settings",
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

// ---------------------------------------------------------------------------
// Subscription Renewal Endpoints
// ---------------------------------------------------------------------------

/**
 * Fetches available subscription plans for pharmacy owners to renew or upgrade.
 */
export function getMySubscriptionPlans() {
  return apiRequest<{ plans: SubscriptionPlanItem[] }>(
    "/pharmacy/me/subscription-plans",
    { method: "GET" }
  );
}

/**
 * Submits a pharmacy subscription renewal payment with channel and transaction details.
 */
export function renewMyPharmacySubscription(payload: {
  planKey: SubscriptionPlanKey;
  paymentChannel: PaymentChannel;
  paymentAccount: string;
  transactionId: string;
}) {
  return apiRequest<{ newEndDate: string }>(
    "/pharmacy/me/subscription/renew",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}
