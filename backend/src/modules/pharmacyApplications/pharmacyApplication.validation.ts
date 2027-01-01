// Zod request-body validation schemas and inferred input types for pharmacy application endpoints.
import { z } from "zod";

// Validates initial pharmacy application registration payloads (owner, store, uploads, and subscription).
export const submitPharmacyApplicationSchema = z.object({
  ownerName: z
    .string()
    .trim()
    .min(2, "Owner name must be at least 2 characters")
    .max(120, "Owner name is too long"),
  email: z.string().trim().email("Please enter a valid email address"),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number")
    .max(30, "Phone number is too long"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password cannot exceed 72 characters"),
  pharmacyName: z
    .string()
    .trim()
    .min(2, "Pharmacy name must be at least 2 characters")
    .max(160, "Pharmacy name is too long"),
  address: z
    .string()
    .trim()
    .min(5, "Please enter the full pharmacy address")
    .max(400, "Address is too long"),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  licenceNumber: z
    .string()
    .trim()
    .min(3, "Please enter a valid pharmacy licence number")
    .max(100, "Licence number is too long"),
  licenceUrl: z.string().trim().url("Please upload the pharmacy licence file"),
  licencePublicId: z.string().trim().min(1, "Licence public ID is required"),
  licenceMimeType: z.string().trim().min(1, "Licence file type is required"),
  logoUrl: z.string().trim().url("Please upload the pharmacy logo"),
  logoPublicId: z.string().trim().min(1, "Logo public ID is required"),
  subscriptionPlan: z.enum(["free_trial", "1_month", "6_months", "1_year"]),
  paymentChannel: z.enum(["bkash", "nagad", "card", "free_trial"]).optional(),
  paymentAccount: z.string().trim().max(40).optional(),
  transactionId: z.string().trim().max(100).optional(),
});

export type SubmitPharmacyApplicationInput = z.infer<
  typeof submitPharmacyApplicationSchema
>;

// Validates credential-based status lookup for pending or rejected pharmacy applicants.
export const checkApplicationStatusSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Please enter your password"),
});

// Validates updates when a rejected pharmacy owner edits and resubmits their application.
export const resubmitPharmacyApplicationSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address"),
  password: z.string().min(6, "Please enter your password"),
  ownerName: z
    .string()
    .trim()
    .min(2, "Owner name must be at least 2 characters")
    .max(120, "Owner name is too long"),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number")
    .max(30, "Phone number is too long"),
  pharmacyName: z
    .string()
    .trim()
    .min(2, "Pharmacy name must be at least 2 characters")
    .max(160, "Pharmacy name is too long"),
  address: z
    .string()
    .trim()
    .min(5, "Please enter the full pharmacy address")
    .max(400, "Address is too long"),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  licenceNumber: z
    .string()
    .trim()
    .min(3, "Please enter a valid pharmacy licence number")
    .max(100, "Licence number is too long"),
  licenceUrl: z.string().trim().url("Please upload the pharmacy licence file"),
  licencePublicId: z.string().trim().min(1, "Licence public ID is required"),
  licenceMimeType: z.string().trim().min(1, "Licence file type is required"),
  logoUrl: z.string().trim().url("Please upload the pharmacy logo"),
  logoPublicId: z.string().trim().min(1, "Logo public ID is required"),
  subscriptionPlan: z.enum(["free_trial", "1_month", "6_months", "1_year"]),
  paymentChannel: z.enum(["bkash", "nagad", "card", "free_trial"]).optional(),
  paymentAccount: z.string().trim().max(40).optional(),
  transactionId: z.string().trim().max(100).optional(),
});

export type ResubmitPharmacyApplicationInput = z.infer<
  typeof resubmitPharmacyApplicationSchema
>;
