import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const WEEKDAYS = [
  "",
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Pharmacy name must be at least 2 characters")
    .max(160, "Pharmacy name is too long"),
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
  address: z
    .string()
    .trim()
    .min(5, "Please enter the full pharmacy address")
    .max(400, "Address is too long"),
  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional()
    .default(""),
});

export const updateLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z
    .string()
    .trim()
    .min(5, "Please enter the pharmacy address")
    .max(400)
    .optional(),
});

export const updateScheduleSchema = z.object({
  openingTime: z
    .string()
    .regex(timeRegex, "Opening time must be in HH:mm format"),
  closingTime: z
    .string()
    .regex(timeRegex, "Closing time must be in HH:mm format"),
  weeklyOffDay: z.enum(WEEKDAYS).optional().default(""),
});

export const updateOpenStatusSchema = z.object({
  isManuallyClosed: z.boolean(),
});

export const updateDeliverySlabsSchema = z.object({
  slabs: z
    .array(
      z.object({
        upperDistanceKm: z.union([
          z.literal(1),
          z.literal(2),
          z.literal(3),
          z.literal(4),
          z.literal(5),
        ]),
        chargeAmount: z
          .number()
          .min(0, "Delivery charge cannot be negative")
          .max(10000, "Delivery charge is too high"),
      })
    )
    .length(5, "All five distance slabs (1 km to 5 km) are required")
    .refine(
      (slabs) => {
        const keys = new Set(slabs.map((s) => s.upperDistanceKm));
        return [1, 2, 3, 4, 5].every((k) => keys.has(k as 1 | 2 | 3 | 4 | 5));
      },
      { message: "Slabs must cover exactly 1, 2, 3, 4, and 5 km." }
    ),
});

export const updateInventorySettingsSchema = z.object({
  lowStockThreshold: z.coerce
    .number()
    .int("Low-stock threshold must be a whole number")
    .min(0, "Threshold cannot be negative")
    .max(10000),
  expiryAlertDays: z.coerce
    .number()
    .int("Expiry alert window must be a whole number of days")
    .min(1, "Must be at least 1 day")
    .max(365, "Cannot exceed 365 days"),
});
