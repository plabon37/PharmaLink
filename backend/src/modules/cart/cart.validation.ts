import { z } from "zod";

export const addToCartSchema = z.object({
  medicineId: z.string().min(1, "Medicine ID is required"),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1"),
  replaceCart: z.boolean().optional().default(false),
});

export const updateCartItemSchema = z.object({
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .min(0, "Quantity cannot be negative"),
});
