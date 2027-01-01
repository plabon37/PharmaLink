/**
 * Zod request validation schemas for medicine creation, updates, stock/price edits, and listing queries.
 */
import { z } from "zod";

// Payload validation for adding a new medicine to a pharmacy's catalogue
export const createMedicineSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Medicine name must be at least 2 characters")
    .max(160),
  genericName: z
    .string()
    .trim()
    .min(2, "Generic name must be at least 2 characters")
    .max(160),
  strength: z
    .string()
    .trim()
    .min(1, "Strength is required (e.g. 500mg)")
    .max(80),
  imageUrl: z.string().trim().url("Please upload a medicine image"),
  imagePublicId: z.string().trim().optional(),
  price: z.coerce
    .number()
    .min(0, "Price cannot be negative")
    .max(1000000),
  stockQty: z.coerce
    .number()
    .int("Stock quantity must be a whole number")
    .min(0, "Stock cannot be negative")
    .max(1000000),
  prescriptionRequired: z.boolean().default(false),
  manufacturer: z
    .string()
    .trim()
    .min(2, "Manufacturer name is required")
    .max(160),
  // Ensure expiryDate parses into a valid Date string
  expiryDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: "Please provide a valid expiry date",
  }),
});

// Partial update schema allowing individual fields to be patched
export const updateMedicineSchema = createMedicineSchema.partial();

// Quick-edit schema for updating only available stock quantity
export const updateStockSchema = z.object({
  stockQty: z.coerce
    .number()
    .int("Stock quantity must be a whole number")
    .min(0, "Stock cannot be negative")
    .max(1000000),
});

// Quick-edit schema for updating only unit price
export const updatePriceSchema = z.object({
  price: z.coerce
    .number()
    .min(0, "Price cannot be negative")
    .max(1000000),
});

// Query parameter schema for paginated catalogue search
export const listMedicinesQuerySchema = z.object({
  search: z.string().trim().optional().default(""),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(10),
});
