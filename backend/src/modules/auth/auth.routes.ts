/**
 * Authentication Routes
 *
 * Exposes public and authenticated endpoints for Super Admin (with OTP),
 * Pharmacy Owner, and Customer authentication and password management.
 */
import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import {
  adminForgotPasswordController,
  adminLoginController,
  adminResendOtpController,
  adminResetPasswordController,
  adminVerifyOtpController,
  changePasswordController,
  customerForgotPasswordController,
  customerLoginController,
  customerRegisterController,
  getMeController,
  logoutController,
  pharmacyForgotPasswordController,
  pharmacyLoginController,
} from "./auth.controller";

const authRouter = Router();

// Super Admin 2-step OTP login and password recovery
authRouter.post("/admin/login", adminLoginController);
authRouter.post("/admin/otp/verify", adminVerifyOtpController);
authRouter.post("/admin/otp/resend", adminResendOtpController);
authRouter.post("/admin/forgot-password", adminForgotPasswordController);
authRouter.post("/admin/reset-password", adminResetPasswordController);

// Pharmacy owner authentication and password recovery
authRouter.post("/pharmacy/login", pharmacyLoginController);
authRouter.post("/pharmacy/forgot-password", pharmacyForgotPasswordController);

// Customer registration, login, and password recovery
authRouter.post("/customer/register", customerRegisterController);
authRouter.post("/customer/login", customerLoginController);
authRouter.post("/customer/forgot-password", customerForgotPasswordController);

// Shared session and account password routes
authRouter.post("/change-password", authenticate, changePasswordController);
authRouter.post("/logout", logoutController);
authRouter.get("/me", authenticate, getMeController);

export { authRouter };
