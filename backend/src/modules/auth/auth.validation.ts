import { z } from "zod";

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const pharmacyLoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const customerRegisterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120, "Name is too long"),
  email: z.string().trim().email("Please enter a valid email address"),
  mobile: z
    .string()
    .trim()
    .min(7, "Please enter a valid mobile number")
    .max(20, "Mobile number is too long"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(72, "Password cannot exceed 72 characters"),
});

export const customerLoginSchema = z.object({
  mobile: z
    .string()
    .trim()
    .min(7, "Please enter your registered mobile number")
    .max(20),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const verifyAdminOtpSchema = z.object({
  challengeToken: z.string().min(1, "OTP challenge token is required"),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "OTP must be a 6-digit code"),
});

export const resendAdminOtpSchema = z.object({
  challengeToken: z.string().min(1, "OTP challenge token is required"),
});

export const adminForgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

export const adminResetPasswordSchema = z.object({
  challengeToken: z.string().min(1, "Reset challenge token is required"),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "OTP must be a 6-digit code"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(72, "Password cannot exceed 72 characters"),
});

export const customerForgotPasswordSchema = z.object({
  mobile: z
    .string()
    .trim()
    .min(7, "Please enter your registered mobile number")
    .max(20),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .max(72, "Password cannot exceed 72 characters"),
});

export const pharmacyForgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .max(72, "Password cannot exceed 72 characters"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6, "Please enter your current password"),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .max(72, "Password cannot exceed 72 characters"),
});
