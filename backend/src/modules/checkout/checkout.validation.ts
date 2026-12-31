import { z } from "zod";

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

export const checkoutSummarySchema = z.object({
  addressId: z.string().trim().optional(),
  newAddress: inlineCheckoutAddressSchema.optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  prescriptionId: z.string().trim().optional(),
});
