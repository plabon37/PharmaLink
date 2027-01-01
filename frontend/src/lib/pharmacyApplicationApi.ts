/**
 * Pharmacy onboarding & application API client module:
 * retrieves public subscription plans, uploads logo/licence documents,
 * submits new pharmacy applications, checks status, and handles resubmissions.
 */
import { apiRequest } from "./api";
import { PaymentChannel } from "./orderApi";

// ---------------------------------------------------------------------------
// Subscription Plan & Application Types
// ---------------------------------------------------------------------------

export type SubscriptionPlanKey = "free_trial" | "1_month" | "6_months" | "1_year";

export interface SubscriptionPlanItem {
  key: SubscriptionPlanKey;
  label: string;
  durationDays: number;
  price: number;
  description: string;
}

export interface UploadedFileResponse {
  url: string;
  publicId: string;
  mimeType: string;
}

export interface SubmitPharmacyApplicationPayload {
  ownerName: string;
  email: string;
  phone: string;
  password: string;
  pharmacyName: string;
  address: string;
  latitude?: number;
  longitude?: number;
  licenceNumber: string;
  licenceUrl: string;
  licencePublicId: string;
  licenceMimeType: string;
  logoUrl: string;
  logoPublicId: string;
  subscriptionPlan: SubscriptionPlanKey;
  paymentChannel?: PaymentChannel | "free_trial";
  paymentAccount?: string;
  transactionId?: string;
}

export interface PharmacyApplicationSummary {
  id: string;
  pharmacyName: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  licenceNumber: string;
  licenceUrl: string;
  licencePublicId?: string;
  licenceMimeType: string;
  logoUrl: string;
  logoPublicId?: string;
  status: "pending" | "approved" | "rejected";
  isSuspended?: boolean;
  rejectionReason?: string | null;
  subscriptionPlan?: SubscriptionPlanKey | null;
  subscriptionPlanLabel?: string | null;
  subscriptionAmount?: number | null;
  subscriptionPaymentStatus?: "paid" | "pending" | null;
  subscriptionPaymentChannel?: PaymentChannel | "free_trial" | null;
  subscriptionPaymentAccount?: string | null;
  subscriptionTransactionId?: string | null;
  subscriptionPaidAt?: string | null;
  submittedAt: string;
}

// ---------------------------------------------------------------------------
// Onboarding, File Upload & Status Endpoints
// ---------------------------------------------------------------------------

/**
 * Fetches available subscription tiers shown during pharmacy registration.
 */
export function getPublicSubscriptionPlans() {
  return apiRequest<{ plans: SubscriptionPlanItem[] }>(
    "/pharmacy-applications/subscription-plans",
    { method: "GET" }
  );
}

/**
 * Frontend API / client helper: upload pharmacy logo file. Used in: page.tsx, page.tsx.
 */
export function uploadPharmacyLogoFile(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  return apiRequest<UploadedFileResponse>(
    "/pharmacy-applications/upload-logo",
    {
      method: "POST",
      body: formData,
    }
  );
}

/**
 * Frontend API / client helper: upload pharmacy licence file. Used in: page.tsx, page.tsx.
 */
export function uploadPharmacyLicenceFile(file: File) {
  const formData = new FormData();
  formData.append("file", file);

  return apiRequest<UploadedFileResponse>(
    "/pharmacy-applications/upload-licence",
    {
      method: "POST",
      body: formData,
    }
  );
}

/**
 * Frontend API / client helper: submit pharmacy application. Used in: pharmacyApplication.controller.ts, pharmacyApplication.routes.ts, pharmacyApplication.service.ts, pharmacyApplication.validation.ts.
 */
export function submitPharmacyApplication(
  payload: SubmitPharmacyApplicationPayload
) {
  return apiRequest<{ application: PharmacyApplicationSummary }>(
    "/pharmacy-applications",
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
}

/**
 * Frontend API / client helper: check pharmacy application status. Used in: pharmacyApplication.controller.ts, pharmacyApplication.service.ts, page.tsx.
 */
export function checkPharmacyApplicationStatus(
  email: string,
  password: string
) {
  return apiRequest<{ application: PharmacyApplicationSummary }>(
    "/pharmacy-applications/check-status",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }
  );
}

export interface ResubmitPharmacyApplicationPayload {
  email: string;
  password: string;
  ownerName: string;
  phone: string;
  pharmacyName: string;
  address: string;
  latitude?: number;
  longitude?: number;
  licenceNumber: string;
  licenceUrl: string;
  licencePublicId: string;
  licenceMimeType: string;
  logoUrl: string;
  logoPublicId: string;
  subscriptionPlan: SubscriptionPlanKey;
  paymentChannel?: PaymentChannel | "free_trial";
  paymentAccount?: string;
  transactionId?: string;
}

/**
 * Frontend API / client helper: resubmit pharmacy application. Used in: pharmacyApplication.controller.ts, pharmacyApplication.routes.ts, pharmacyApplication.service.ts, pharmacyApplication.validation.ts.
 */
export function resubmitPharmacyApplication(
  id: string,
  payload: ResubmitPharmacyApplicationPayload
) {
  return apiRequest<{ application: PharmacyApplicationSummary }>(
    `/pharmacy-applications/${id}/resubmit`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}
