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

authRouter.post("/admin/login", adminLoginController);
authRouter.post("/admin/otp/verify", adminVerifyOtpController);
authRouter.post("/admin/otp/resend", adminResendOtpController);
authRouter.post("/admin/forgot-password", adminForgotPasswordController);
authRouter.post("/admin/reset-password", adminResetPasswordController);

authRouter.post("/pharmacy/login", pharmacyLoginController);
authRouter.post("/pharmacy/forgot-password", pharmacyForgotPasswordController);

authRouter.post("/customer/register", customerRegisterController);
authRouter.post("/customer/login", customerLoginController);
authRouter.post("/customer/forgot-password", customerForgotPasswordController);

authRouter.post("/change-password", authenticate, changePasswordController);
authRouter.post("/logout", logoutController);
authRouter.get("/me", authenticate, getMeController);

export { authRouter };
