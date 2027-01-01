/**
 * Zod request validation schemas for checkout summary calculation.
 */
import { z } from "zod";

// Schema for an inline delivery address entered directly during checkout.
export const inlineCheckoutAddressSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  mobile: z.string().trim().min(7).max(20),
  division: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  area: z.string().trim().min(2).max(120),
  fullAddress: z.string().trim().min(5).max(300),
  houseRoad: z.string().trim().min(1).max(160),
  deliveryInstructions: z.string().trim().max(300).optional().default(""),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

// Schema for checkout summary requests accepting saved address ID, new address, coordinates, and prescription ID.
export const checkoutSummarySchema = z.object({
  addressId: z.string().trim().optional(),
  newAddress: inlineCheckoutAddressSchema.optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  prescriptionId: z.string().trim().optional(),
});
