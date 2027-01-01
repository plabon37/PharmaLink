/**
 * Zod request validation schemas for cart mutation payloads.
 */
import { z } from "zod";

// Payload schema for adding an item to the cart (with optional pharmacy replacement flag).
export const addToCartSchema = z.object({
  medicineId: z.string().min(1, "Medicine ID is required"),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1"),
  replaceCart: z.boolean().optional().default(false),
});

// Payload schema for updating a cart item's quantity (0 removes the item).
export const updateCartItemSchema = z.object({
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .min(0, "Quantity cannot be negative"),
});
