/**
 * Authentication HTTP Controllers
 *
 * Handles login, registration, OTP verification, password reset/change,
 * session cookie management, and guest-cart merging across all user roles.
 */
import { NextFunction, Request, Response } from "express";
import { env } from "../../config/env";
import { sendSuccess } from "../../utils/apiResponse";
import { clearAuthCookie, setAuthCookie } from "../../utils/jwt";
import { GUEST_CART_COOKIE_NAME } from "../cart/cart.controller";
import { mergeGuestCartToCustomer } from "../cart/cart.service";
import {
  changeAccountPassword,
  forgotCustomerPassword,
  forgotPharmacyPassword,
  initiateAdminForgotPassword,
  initiateAdminLogin,
  loginCustomerAccount,
  loginPharmacyOwner,
  registerCustomerAccount,
  resendAdminOtp,
  resetAdminPassword,
  verifyAdminLoginOtp,
} from "./auth.service";
import {
  adminForgotPasswordSchema,
  adminLoginSchema,
  adminResetPasswordSchema,
  changePasswordSchema,
  customerForgotPasswordSchema,
  customerLoginSchema,
  customerRegisterSchema,
  pharmacyForgotPasswordSchema,
  pharmacyLoginSchema,
  resendAdminOtpSchema,
  verifyAdminOtpSchema,
} from "./auth.validation";

// --- Super Admin Authentication & Password Recovery ---

/**
 * Express HTTP controller: admin login controller. Used in: auth.routes.ts.
 */
export async function adminLoginController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = adminLoginSchema.parse(req.body);
    // Step 1 of Admin 2FA: verify password and issue an OTP challenge token
    const result = await initiateAdminLogin(body.email, body.password);
    sendSuccess(
      res,
      result,
      "OTP sent to your registered Super Admin email."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: admin verify otp controller. Used in: auth.routes.ts.
 */
export async function adminVerifyOtpController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = verifyAdminOtpSchema.parse(req.body);
    // Step 2 of Admin 2FA: validate OTP and set HTTP-only session cookie
    const { sessionToken, user } = await verifyAdminLoginOtp(
      body.challengeToken,
      body.otp
    );
    setAuthCookie(res, sessionToken);
    sendSuccess(res, { user }, "Super Admin login verified successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: admin resend otp controller. Used in: auth.routes.ts.
 */
export async function adminResendOtpController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = resendAdminOtpSchema.parse(req.body);
    const result = await resendAdminOtp(body.challengeToken);
    sendSuccess(res, result, "A new OTP has been sent to your email.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: admin forgot password controller. Used in: auth.routes.ts.
 */
export async function adminForgotPasswordController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = adminForgotPasswordSchema.parse(req.body);
    const result = await initiateAdminForgotPassword(body.email);
    sendSuccess(
      res,
      result,
      "Password reset OTP sent to your registered email."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: admin reset password controller. Used in: auth.routes.ts.
 */
export async function adminResetPasswordController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = adminResetPasswordSchema.parse(req.body);
    await resetAdminPassword(
      body.challengeToken,
      body.otp,
      body.newPassword
    );
    // Invalidate any active session cookie after password reset
    clearAuthCookie(res);
    sendSuccess(
      res,
      null,
      "Password has been reset successfully. Please log in with your new password."
    );
  } catch (error) {
    next(error);
  }
}

// --- Shared Session Endpoints ---

/**
 * Express HTTP controller: logout controller. Used in: auth.routes.ts.
 */
export async function logoutController(
  _req: Request,
  res: Response
): Promise<void> {
  clearAuthCookie(res);
  sendSuccess(res, null, "Logged out successfully.");
}

/**
 * Express HTTP controller: get me controller. Used in: auth.routes.ts.
 */
export async function getMeController(
  req: Request,
  res: Response
): Promise<void> {
  sendSuccess(res, { user: req.user }, "Authenticated user profile.");
}

// --- Pharmacy Owner Authentication ---

/**
 * Express HTTP controller: pharmacy login controller. Used in: auth.routes.ts.
 */
export async function pharmacyLoginController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = pharmacyLoginSchema.parse(req.body);
    const { sessionToken, user, pharmacy } = await loginPharmacyOwner(
      body.email,
      body.password
    );
    setAuthCookie(res, sessionToken);
    sendSuccess(
      res,
      { user, pharmacy },
      "Pharmacy owner signed in successfully."
    );
  } catch (error) {
    next(error);
  }
}

// --- Customer Registration & Login (with Guest Cart Merge) ---

/**
 * Express HTTP controller: customer register controller. Used in: auth.routes.ts.
 */
export async function customerRegisterController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = customerRegisterSchema.parse(req.body);
    const { sessionToken, user } = await registerCustomerAccount(body);
    // Merge any anonymous guest cart items into the newly registered customer's cart
    const guestKey = req.cookies?.[GUEST_CART_COOKIE_NAME] as
      | string
      | undefined;
    await mergeGuestCartToCustomer(guestKey, user.id);
    if (guestKey) {
      res.clearCookie(GUEST_CART_COOKIE_NAME, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: env.NODE_ENV === "production" ? "none" : "lax",
        path: "/",
      });
    }
    setAuthCookie(res, sessionToken);
    sendSuccess(res, { user }, "Customer account created successfully.", 201);
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: customer login controller. Used in: auth.routes.ts.
 */
export async function customerLoginController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = customerLoginSchema.parse(req.body);
    const { sessionToken, user } = await loginCustomerAccount(
      body.mobile,
      body.password
    );
    // Transfer any guest cart items into the customer's persisted cart and clear guest cookie
    const guestKey = req.cookies?.[GUEST_CART_COOKIE_NAME] as
      | string
      | undefined;
    await mergeGuestCartToCustomer(guestKey, user.id);
    if (guestKey) {
      res.clearCookie(GUEST_CART_COOKIE_NAME, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: env.NODE_ENV === "production" ? "none" : "lax",
        path: "/",
      });
    }
    setAuthCookie(res, sessionToken);
    sendSuccess(res, { user }, "Signed in successfully.");
  } catch (error) {
    next(error);
  }
}

// --- Password Recovery & Account Password Updates ---

/**
 * Express HTTP controller: customer forgot password controller. Used in: auth.routes.ts.
 */
export async function customerForgotPasswordController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = customerForgotPasswordSchema.parse(req.body);
    await forgotCustomerPassword(body.mobile, body.newPassword);
    sendSuccess(
      res,
      null,
      "Password updated successfully. You can now sign in with your new password."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: pharmacy forgot password controller. Used in: auth.routes.ts.
 */
export async function pharmacyForgotPasswordController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = pharmacyForgotPasswordSchema.parse(req.body);
    await forgotPharmacyPassword(body.email, body.newPassword);
    sendSuccess(
      res,
      null,
      "Password updated successfully. You can now sign in with your new password."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: change password controller. Used in: auth.routes.ts.
 */
export async function changePasswordController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Authentication required." });
      return;
    }
    const body = changePasswordSchema.parse(req.body);
    await changeAccountPassword(
      req.user.id,
      body.currentPassword,
      body.newPassword
    );
    sendSuccess(res, null, "Password changed successfully.");
  } catch (error) {
    next(error);
  }
}
