/**
 * Admin Request Validation Schemas
 *
 * Zod schemas used by admin controllers to coerce and validate query parameters
 * and request bodies for applications, customers, logs, CMS content, and plans.
 */
import { z } from "zod";

// Query params for filtering and paginating pharmacy applications
export const listApplicationsQuerySchema = z.object({
  status: z
    .enum(["all", "pending", "approved", "rejected", "suspended"])
    .optional()
    .default("all"),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(9),
});

// Body payload required when rejecting a pending pharmacy application
export const rejectApplicationSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Rejection reason must be at least 5 characters")
    .max(500, "Rejection reason cannot exceed 500 characters"),
});

// Query params for searching and paginating customer accounts
export const listCustomersQuerySchema = z.object({
  search: z.string().trim().optional().default(""),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(15),
});

// Query params for paginating the admin audit log feed
export const listLogsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

// Body payload for saving landing page CMS draft content and hero carousel slides
export const updateContentDraftSchema = z.object({
  siteName: z.string().trim().min(1).max(80),
  siteTagline: z.string().trim().max(120).optional().default("Trusted Pharmacy Marketplace"),
  logoUrl: z.string().trim().optional().default(""),
  heroBadge: z.string().trim().min(1).max(120),
  heroTitle: z.string().trim().min(2).max(200),
  heroSubtitle: z.string().trim().min(2).max(500),
  heroImageUrl: z.string().trim().optional().default(""),
  heroImages: z.array(z.string().trim().min(1)).max(10).optional().default([]),
  heroSlides: z
    .array(
      z.object({
        imageUrl: z.string().trim().min(1, "Slide image URL is required"),
        badge: z.string().trim().max(120).optional().default(""),
        title: z.string().trim().max(200).optional().default(""),
        subtitle: z.string().trim().max(500).optional().default(""),
      })
    )
    .max(10)
    .optional()
    .default([]),
  heroSlideIntervalMs: z.coerce.number().int().min(2000).max(15000).optional().default(4000),
  aboutTitle: z.string().trim().min(2).max(120),
  aboutDescription: z.string().trim().min(2).max(1000),
  contactEmail: z.string().trim().email(),
  contactPhone: z.string().trim().min(4).max(40),
  contactAddress: z.string().trim().min(2).max(200),
  footerText: z.string().trim().min(2).max(400),
});

// Body payload for updating paid subscription tier prices (in BDT)
export const updateSubscriptionPlansSchema = z.object({
  "1_month": z.coerce.number().min(0, "Price must be 0 or greater"),
  "6_months": z.coerce.number().min(0, "Price must be 0 or greater"),
  "1_year": z.coerce.number().min(0, "Price must be 0 or greater"),
});
