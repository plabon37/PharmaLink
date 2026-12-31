import { z } from "zod";
import { checkoutSummarySchema } from "../checkout/checkout.validation";

export const initDemoPaymentSchema = checkoutSummarySchema.extend({
  idempotencyKey: z.string().trim().min(8).max(100),
});

export const completeDemoPaymentSchema = checkoutSummarySchema.extend({
  transactionId: z.string().trim().min(8).max(100),
  paymentChannel: z.enum(["bkash", "nagad", "card"]),
  paymentAccount: z.string().trim().min(4).max(40),
});

export const listPharmacyOrdersQuerySchema = z.object({
  status: z
    .enum(["all", "pending", "confirmed", "delivered", "cancelled"])
    .optional()
    .default("all"),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});
