/**
 * Authentication API helpers for Admin 2FA/OTP flows, session inspection,
 * logout cleanup, password resets, and authenticated password changes.
 */
import { apiRequest } from "./api";

// ---------------------------------------------------------------------------
// Auth Types
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: string;
  role: "super_admin" | "pharmacy_owner" | "customer";
  name: string;
  email: string;
  mobile?: string;
  accountStatus: "active" | "pending" | "suspended";
}

export interface OtpChallengeResponse {
  challengeToken: string;
  expiresAt: string;
  resendAvailableAt: string;
  deliveredVia: "smtp" | "dev_console";
}

// ---------------------------------------------------------------------------
// Super Admin Login & OTP Flows
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: admin login. Used in: auth.controller.ts, auth.routes.ts, auth.validation.ts, page.tsx.
 */
export function adminLogin(email: string, password: string) {
  return apiRequest<OtpChallengeResponse>("/auth/admin/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

/**
 * Frontend API / client helper: verify admin otp. Used in: auth.controller.ts, auth.validation.ts, page.tsx.
 */
export function verifyAdminOtp(challengeToken: string, otp: string) {
  return apiRequest<{ user: AuthUser }>("/auth/admin/otp/verify", {
    method: "POST",
    body: JSON.stringify({ challengeToken, otp }),
  });
}

/**
 * Frontend API / client helper: resend admin otp. Used in: auth.controller.ts, auth.service.ts, auth.validation.ts, page.tsx.
 */
export function resendAdminOtp(challengeToken: string) {
  return apiRequest<OtpChallengeResponse>("/auth/admin/otp/resend", {
    method: "POST",
    body: JSON.stringify({ challengeToken }),
  });
}

/**
 * Frontend API / client helper: admin forgot password. Used in: auth.controller.ts, auth.routes.ts, auth.validation.ts, page.tsx.
 */
export function adminForgotPassword(email: string) {
  return apiRequest<OtpChallengeResponse>("/auth/admin/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

/**
 * Frontend API / client helper: admin reset password. Used in: auth.controller.ts, auth.routes.ts, auth.validation.ts, page.tsx.
 */
export function adminResetPassword(
  challengeToken: string,
  otp: string,
  newPassword: string
) {
  return apiRequest<null>("/auth/admin/reset-password", {
    method: "POST",
    body: JSON.stringify({ challengeToken, otp, newPassword }),
  });
}

// ---------------------------------------------------------------------------
// Session & Logout Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: get current user. Used in: page.tsx, page.tsx, PortalMenu.tsx.
 */
export function getCurrentUser() {
  return apiRequest<{ user: AuthUser }>("/auth/me", {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: logout user. Used in: page.tsx, page.tsx, page.tsx, page.tsx.
 */
export function logoutUser() {
  // Clear cached customer location and reset navbar cart badge immediately on logout
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem("pharmalink_customer_location");
    } catch {
      // Ignore storage errors
    }
    window.dispatchEvent(
      new CustomEvent("pharmalink:cart-updated", { detail: { totalItems: 0 } })
    );
  }
  return apiRequest<null>("/auth/logout", {
    method: "POST",
  });
}

// ---------------------------------------------------------------------------
// Password Recovery & Change Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: customer forgot password. Used in: auth.controller.ts, auth.routes.ts, auth.validation.ts, page.tsx.
 */
export function customerForgotPassword(mobile: string, newPassword: string) {
  return apiRequest<null>("/auth/customer/forgot-password", {
    method: "POST",
    body: JSON.stringify({ mobile, newPassword }),
  });
}

/**
 * Frontend API / client helper: pharmacy forgot password. Used in: auth.controller.ts, auth.routes.ts, auth.validation.ts, page.tsx.
 */
export function pharmacyForgotPassword(email: string, newPassword: string) {
  return apiRequest<null>("/auth/pharmacy/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email, newPassword }),
  });
}

/**
 * Frontend API / client helper: change password. Used in: auth.controller.ts, auth.routes.ts, auth.validation.ts, ChangePasswordCard.tsx.
 */
export function changePassword(currentPassword: string, newPassword: string) {
  return apiRequest<null>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
