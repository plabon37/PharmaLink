/**
 * Zod query validation schemas for pharmacy discovery and public store medicine search.
 */
import { z } from "zod";

// Required coordinates for searching nearby pharmacies.
export const nearbyPharmaciesQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

// Optional coordinates for calculating distance/delivery fees on a specific store page.
export const storeDetailQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});

// Search and pagination parameters for browsing a pharmacy's public medicine catalog.
export const storeMedicinesQuerySchema = z.object({
  search: z.string().trim().optional().default(""),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().min(1).max(1000).optional().default(100),
});
