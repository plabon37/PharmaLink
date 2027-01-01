/**
 * Admin API client module for Super Admin dashboard operations:
 * platform overview metrics, pharmacy application review/suspension,
 * customer management, activity logs, CMS website content, and subscriptions.
 */
import { apiRequest } from "./api";
import { PaymentChannel } from "./orderApi";
import {
  SubscriptionPlanItem,
  SubscriptionPlanKey,
} from "./pharmacyApplicationApi";

// ---------------------------------------------------------------------------
// Overview & Pharmacy Application Types
// ---------------------------------------------------------------------------

export interface AdminOverview {
  totalRegisteredPharmacies: number;
  approvedPharmacies: number;
  pendingPharmacyApplications: number;
  suspendedPharmacies: number;
  totalCustomers: number;
}

export type ApplicationFilterStatus =
  | "all"
  | "pending"
  | "approved"
  | "rejected"
  | "suspended";

export interface AdminPharmacyApplicationItem {
  id: string;
  ownerId: string;
  pharmacyName: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  licenceNumber: string;
  licenceUrl: string;
  licenceMimeType: string;
  logoUrl: string;
  status: "pending" | "approved" | "rejected";
  isSuspended: boolean;
  suspendedReason?: "admin" | "subscription_expired" | null;
  rejectionReason: string | null;
  subscriptionPlan?: SubscriptionPlanKey | null;
  subscriptionPlanLabel?: string | null;
  subscriptionAmount?: number | null;
  subscriptionStartDate?: string | null;
  subscriptionEndDate?: string | null;
  daysRemaining?: number | null;
  isSubscriptionExpired?: boolean;
  isExpiringSoon?: boolean;
  subscriptionAdminOverride?: boolean;
  subscriptionPaymentStatus?: "paid" | "pending" | "refunded" | null;
  subscriptionPaymentChannel?: PaymentChannel | "free_trial" | null;
  subscriptionPaymentAccount?: string | null;
  subscriptionTransactionId?: string | null;
  subscriptionPaidAt?: string | null;
  submittedAt: string;
  reviewedAt: string | null;
}

export interface PaginatedApplicationsResponse {
  items: AdminPharmacyApplicationItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ---------------------------------------------------------------------------
// Pharmacy Application & Overview Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: get admin overview. Used in: admin.controller.ts, admin.routes.ts, admin.service.ts, page.tsx.
 */
export function getAdminOverview() {
  return apiRequest<{ overview: AdminOverview }>("/admin/overview", {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: list admin applications. Used in: page.tsx.
 */
export function listAdminApplications(
  status: ApplicationFilterStatus = "all",
  page = 1,
  limit = 9
) {
  const params = new URLSearchParams({
    status,
    page: String(page),
    limit: String(limit),
  });
  return apiRequest<PaginatedApplicationsResponse>(
    `/admin/pharmacy-applications?${params.toString()}`,
    { method: "GET" }
  );
}

/**
 * Frontend API / client helper: approve admin application. Used in: page.tsx.
 */
export function approveAdminApplication(id: string) {
  return apiRequest<{ application: AdminPharmacyApplicationItem }>(
    `/admin/pharmacy-applications/${id}/approve`,
    { method: "PATCH" }
  );
}

/**
 * Frontend API / client helper: reject admin application. Used in: page.tsx.
 */
export function rejectAdminApplication(id: string, reason: string) {
  return apiRequest<{ application: AdminPharmacyApplicationItem }>(
    `/admin/pharmacy-applications/${id}/reject`,
    {
      method: "PATCH",
      body: JSON.stringify({ reason }),
    }
  );
}

/**
 * Frontend API / client helper: suspend admin pharmacy. Used in: page.tsx.
 */
export function suspendAdminPharmacy(id: string) {
  return apiRequest<{ application: AdminPharmacyApplicationItem }>(
    `/admin/pharmacy-applications/${id}/suspend`,
    { method: "PATCH" }
  );
}

/**
 * Frontend API / client helper: reactivate admin pharmacy. Used in: page.tsx.
 */
export function reactivateAdminPharmacy(id: string) {
  return apiRequest<{ application: AdminPharmacyApplicationItem }>(
    `/admin/pharmacy-applications/${id}/reactivate`,
    { method: "PATCH" }
  );
}

// ---------------------------------------------------------------------------
// Customer, Activity Log & CMS Content Types
// ---------------------------------------------------------------------------

export interface AdminCustomerItem {
  id: string;
  name: string;
  email: string;
  mobile: string;
  accountStatus: "active" | "pending" | "suspended";
  createdAt: string;
}

export interface AdminActivityLogItem {
  id: string;
  actionType: string;
  targetType: string;
  details: string;
  adminName: string;
  adminEmail: string;
  createdAt: string;
}

export interface HeroSlideItem {
  imageUrl: string;
  badge: string;
  title: string;
  subtitle: string;
}

export interface WebsiteContentBlock {
  siteName: string;
  siteTagline?: string;
  logoUrl: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroImages?: string[];
  heroSlides?: HeroSlideItem[];
  heroSlideIntervalMs?: number;
  aboutTitle: string;
  aboutDescription: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  footerText: string;
}

// ---------------------------------------------------------------------------
// Customer Management & Activity Log Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: list admin customers. Used in: page.tsx.
 */
export function listAdminCustomers(search = "", page = 1, limit = 15) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search.trim()) params.set("search", search.trim());
  return apiRequest<{
    items: AdminCustomerItem[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>(`/admin/customers?${params.toString()}`, { method: "GET" });
}

/**
 * Frontend API / client helper: suspend admin customer. Used in: page.tsx.
 */
export function suspendAdminCustomer(id: string) {
  return apiRequest<{ customer: AdminCustomerItem }>(
    `/admin/customers/${id}/suspend`,
    { method: "PATCH" }
  );
}

/**
 * Frontend API / client helper: reactivate admin customer. Used in: page.tsx.
 */
export function reactivateAdminCustomer(id: string) {
  return apiRequest<{ customer: AdminCustomerItem }>(
    `/admin/customers/${id}/reactivate`,
    { method: "PATCH" }
  );
}

/**
 * Frontend API / client helper: list admin activity logs. Used in: page.tsx.
 */
export function listAdminActivityLogs(page = 1, limit = 20) {
  return apiRequest<{
    items: AdminActivityLogItem[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>(`/admin/activity-logs?page=${page}&limit=${limit}`, { method: "GET" });
}

// ---------------------------------------------------------------------------
// Website Content (CMS Draft / Publish / Asset Upload) Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: get admin content. Used in: admin.controller.ts, admin.routes.ts, page.tsx.
 */
export function getAdminContent() {
  return apiRequest<{
    draft: WebsiteContentBlock;
    published: WebsiteContentBlock;
    publishedAt: string | null;
  }>("/admin/content", { method: "GET" });
}

/**
 * Frontend API / client helper: save admin content draft. Used in: page.tsx.
 */
export function saveAdminContentDraft(draft: WebsiteContentBlock) {
  return apiRequest<{
    draft: WebsiteContentBlock;
    published: WebsiteContentBlock;
    publishedAt: string | null;
  }>("/admin/content/draft", {
    method: "PATCH",
    body: JSON.stringify(draft),
  });
}

/**
 * Frontend API / client helper: publish admin content. Used in: page.tsx.
 */
export function publishAdminContent() {
  return apiRequest<{
    draft: WebsiteContentBlock;
    published: WebsiteContentBlock;
    publishedAt: string | null;
  }>("/admin/content/publish", { method: "POST" });
}

/**
 * Frontend API / client helper: upload admin content asset. Used in: page.tsx.
 */
export function uploadAdminContentAsset(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest<{ url: string; publicId: string }>(
    "/admin/content/upload-asset",
    {
      method: "POST",
      body: formData,
    }
  );
}

// ---------------------------------------------------------------------------
// Subscription & Revenue Management Types & Endpoints
// ---------------------------------------------------------------------------

export interface AdminSubscriptionRecord {
  id?: string;
  applicationId: string;
  pharmacyName: string;
  ownerName: string;
  email: string;
  phone: string;
  applicationStatus: "pending" | "approved" | "rejected";
  planKey: SubscriptionPlanKey;
  planLabel: string;
  amount: number;
  paymentType?: "registration" | "renewal" | "free_grant" | "free_trial" | "backfill";
  paymentStatus: "paid" | "pending" | "refunded";
  paymentChannel: PaymentChannel | "admin_free" | "free_trial" | "system_backfill" | null;
  paymentAccount: string | null;
  transactionId: string | null;
  periodEnd?: string;
  paidAt: string;
}

export interface AdminSubscriptionsDashboardResponse {
  plans: SubscriptionPlanItem[];
  summary: {
    totalRevenue: number;
    totalPaidPharmacies: number;
    byPlan: {
      "1_month": { count: number; revenue: number };
      "6_months": { count: number; revenue: number };
      "1_year": { count: number; revenue: number };
    };
  };
  records: AdminSubscriptionRecord[];
}

/**
 * Fetches subscription plan settings, revenue summary metrics, and payment records.
 */
export function getAdminSubscriptions() {
  return apiRequest<AdminSubscriptionsDashboardResponse>(
    "/admin/subscriptions",
    { method: "GET" }
  );
}

/**
 * Updates pricing for the 1-month, 6-month, and 1-year pharmacy subscription plans.
 */
export function updateAdminSubscriptionPlans(prices: {
  "1_month": number;
  "6_months": number;
  "1_year": number;
}) {
  return apiRequest<{ plans: SubscriptionPlanItem[] }>(
    "/admin/subscriptions/plans",
    {
      method: "PATCH",
      body: JSON.stringify(prices),
    }
  );
}

/**
 * Grants a complimentary one-month subscription extension to a pharmacy application.
 */
export function grantAdminFreeMonth(applicationId: string) {
  return apiRequest<{ pharmacyName: string; newEndDate: string }>(
    `/admin/pharmacy-applications/${applicationId}/grant-free-month`,
    { method: "POST" }
  );
}
