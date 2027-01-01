/**
 * Authentication Request Validation Schemas
 *
 * Zod schemas validating login, registration, OTP verification, and password
 * reset/change payloads for Super Admins, pharmacy owners, and customers.
 */
import { z } from "zod";

// Super Admin email + password login payload
export const adminLoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

// Pharmacy owner email + password login payload
export const pharmacyLoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

// New customer sign-up payload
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

// Customer mobile + password login payload
export const customerLoginSchema = z.object({
  mobile: z
    .string()
    .trim()
    .min(7, "Please enter your registered mobile number")
    .max(20),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

// Super Admin 6-digit OTP verification payload
export const verifyAdminOtpSchema = z.object({
  challengeToken: z.string().min(1, "OTP challenge token is required"),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "OTP must be a 6-digit code"),
});

// Payload to request a fresh Super Admin OTP code
export const resendAdminOtpSchema = z.object({
  challengeToken: z.string().min(1, "OTP challenge token is required"),
});

// Super Admin password reset initiation payload
export const adminForgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
});

// Super Admin password reset completion payload (OTP + stronger 8-char password)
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

// Customer forgot-password reset payload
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

// Pharmacy owner forgot-password reset payload
export const pharmacyForgotPasswordSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .max(72, "Password cannot exceed 72 characters"),
});

// Authenticated user password change payload
export const changePasswordSchema = z.object({
  currentPassword: z.string().min(6, "Please enter your current password"),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .max(72, "Password cannot exceed 72 characters"),
});
