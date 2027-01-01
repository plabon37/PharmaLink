/**
 * Zod request validation schemas for customer profile updates and delivery addresses.
 */
import { z } from "zod";

// Validation schema for updating customer account name and email.
export const updateCustomerProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(120),
  email: z.string().trim().email("Please enter a valid email address"),
});

// Validation schema for creating a saved delivery address.
export const addressInputSchema = z.object({
  fullName: z.string().trim().min(2, "Recipient name is required").max(120),
  mobile: z.string().trim().min(7, "Valid mobile number is required").max(20),
  division: z.string().trim().min(2, "Division is required").max(80),
  district: z.string().trim().min(2, "District is required").max(80),
  area: z.string().trim().min(2, "Area/Upazila is required").max(120),
  fullAddress: z.string().trim().min(5, "Full address is required").max(300),
  houseRoad: z.string().trim().min(1, "House/Road is required").max(160),
  deliveryInstructions: z.string().trim().max(300).optional().default(""),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  isDefault: z.boolean().optional().default(false),
});

// Partial variant allowing selective field updates on existing addresses.
export const updateAddressSchema = addressInputSchema.partial();
