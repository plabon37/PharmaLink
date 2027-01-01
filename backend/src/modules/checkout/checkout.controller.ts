/**
 * Checkout HTTP controller for previewing order totals, delivery eligibility,
 * and prescription verification before order placement.
 */
import { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse";
import { computeCheckoutSummary } from "./checkout.service";
import { checkoutSummarySchema } from "./checkout.validation";

/**
 * Express HTTP controller: checkout summary controller. Used in: checkout.routes.ts.
 */
export async function checkoutSummaryController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate delivery address/coordinates and optional prescription ID, then compute summary.
    const body = checkoutSummarySchema.parse(req.body);
    const summary = await computeCheckoutSummary(req.user!.id, body);
    sendSuccess(res, { summary }, "Checkout summary calculated.");
  } catch (error) {
    next(error);
  }
}
