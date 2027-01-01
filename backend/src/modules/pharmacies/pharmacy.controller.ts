/**
 * Express HTTP controllers for pharmacy owner storefront management, analytics reports,
 * delivery slab pricing, and subscription renewal.
 */
import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { AppError } from "../../utils/AppError";
import { sendSuccess } from "../../utils/apiResponse";
import { renewPharmacySubscription } from "../subscriptions/subscriptionLifecycle.service";
import { listSubscriptionPlans } from "../subscriptions/subscriptionPlan.service";
import {
  getMyPharmacy,
  getMyPharmacyDeliverySlabs,
  getMyPharmacyOverview,
  getMyPharmacyReports,
  updateMyInventorySettings,
  updateMyPharmacyDeliverySlabs,
  updateMyPharmacyLocation,
  updateMyPharmacyLogo,
  updateMyPharmacyOpenStatus,
  updateMyPharmacyProfile,
  updateMyPharmacySchedule,
} from "./pharmacy.service";
import {
  updateDeliverySlabsSchema,
  updateInventorySettingsSchema,
  updateLocationSchema,
  updateOpenStatusSchema,
  updateProfileSchema,
  updateScheduleSchema,
} from "./pharmacy.validation";

// --- Profile, Overview & Storefront Media ---

/**
 * Express HTTP controller: get my pharmacy controller. Used in: pharmacy.routes.ts.
 */
export async function getMyPharmacyController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Load the pharmacy profile alongside subscription status (allowed even if expired)
    const pharmacy = await getMyPharmacy(req.user!.id);
    sendSuccess(
      res,
      { user: req.user, pharmacy },
      "Pharmacy session fetched successfully."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: get my pharmacy overview controller. Used in: pharmacy.routes.ts.
 */
export async function getMyPharmacyOverviewController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Fetch dashboard KPI counters (orders, stock alerts, today's sales)
    const overview = await getMyPharmacyOverview(req.user!.id);
    sendSuccess(res, overview, "Pharmacy overview fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update my pharmacy profile controller. Used in: pharmacy.routes.ts.
 */
export async function updateMyPharmacyProfileController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = updateProfileSchema.parse(req.body);
    const pharmacy = await updateMyPharmacyProfile(req.user!.id, body);
    sendSuccess(res, { pharmacy }, "Pharmacy profile updated successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update my pharmacy logo controller. Used in: pharmacy.routes.ts.
 */
export async function updateMyPharmacyLogoController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Require a multipart file upload before updating the Cloudinary logo
    if (!req.file) {
      throw new AppError("Please select a logo image file to upload.", 400);
    }
    const pharmacy = await updateMyPharmacyLogo(req.user!.id, req.file.buffer);
    sendSuccess(res, { pharmacy }, "Pharmacy logo updated successfully.");
  } catch (error) {
    next(error);
  }
}

// --- Location, Schedule & Operational Availability ---

/**
 * Express HTTP controller: update my pharmacy location controller. Used in: pharmacy.routes.ts.
 */
export async function updateMyPharmacyLocationController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = updateLocationSchema.parse(req.body);
    const pharmacy = await updateMyPharmacyLocation(req.user!.id, body);
    sendSuccess(res, { pharmacy }, "Pharmacy map location saved successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update my pharmacy schedule controller. Used in: pharmacy.routes.ts.
 */
export async function updateMyPharmacyScheduleController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = updateScheduleSchema.parse(req.body);
    const pharmacy = await updateMyPharmacySchedule(req.user!.id, body);
    sendSuccess(res, { pharmacy }, "Pharmacy schedule updated successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update my pharmacy open status controller. Used in: pharmacy.routes.ts.
 */
export async function updateMyPharmacyOpenStatusController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = updateOpenStatusSchema.parse(req.body);
    const pharmacy = await updateMyPharmacyOpenStatus(
      req.user!.id,
      body.isManuallyClosed
    );
    sendSuccess(
      res,
      { pharmacy },
      body.isManuallyClosed
        ? "Pharmacy marked as Temporarily Closed."
        : "Pharmacy reopened according to schedule."
    );
  } catch (error) {
    next(error);
  }
}

// --- Delivery Slabs, Inventory Settings & Sales Reports ---

/**
 * Express HTTP controller: get my pharmacy delivery slabs controller. Used in: pharmacy.routes.ts.
 */
export async function getMyPharmacyDeliverySlabsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getMyPharmacyDeliverySlabs(req.user!.id);
    sendSuccess(res, data, "Delivery slabs fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update my pharmacy delivery slabs controller. Used in: pharmacy.routes.ts.
 */
export async function updateMyPharmacyDeliverySlabsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate that all five 1-5 km distance brackets are provided
    const body = updateDeliverySlabsSchema.parse(req.body);
    const data = await updateMyPharmacyDeliverySlabs(req.user!.id, body.slabs);
    sendSuccess(res, data, "Delivery slabs updated successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update my inventory settings controller. Used in: pharmacy.routes.ts.
 */
export async function updateMyInventorySettingsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = updateInventorySettingsSchema.parse(req.body);
    const pharmacy = await updateMyInventorySettings(req.user!.id, body);
    sendSuccess(res, { pharmacy }, "Inventory alert thresholds updated.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: get my pharmacy reports controller. Used in: pharmacy.routes.ts.
 */
export async function getMyPharmacyReportsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Compute total, daily, monthly, and per-medicine sales metrics
    const reports = await getMyPharmacyReports(req.user!.id);
    sendSuccess(res, { reports }, "Sales reports fetched successfully.");
  } catch (error) {
    next(error);
  }
}

// --- Subscription Plans & Renewal ---

// Validation schema for paid subscription renewal transactions
const renewSubscriptionSchema = z.object({
  planKey: z.enum(["1_month", "6_months", "1_year"]),
  paymentChannel: z.enum(["bkash", "nagad", "card"]),
  paymentAccount: z.string().trim().min(4).max(40),
  transactionId: z.string().trim().min(8).max(100),
});

/**
 * Fetches active subscription plan tiers available for pharmacy renewal.
 */
export async function getMySubscriptionPlansController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const plans = await listSubscriptionPlans();
    sendSuccess(res, { plans }, "Subscription plans fetched.");
  } catch (error) {
    next(error);
  }
}

/**
 * Processes a subscription renewal payment and reactivates an expired pharmacy store.
 */
export async function renewMySubscriptionController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = renewSubscriptionSchema.parse(req.body);
    const result = await renewPharmacySubscription(req.user!.id, body);
    sendSuccess(
      res,
      { newEndDate: result.newEndDate },
      "Subscription renewed and store activated successfully."
    );
  } catch (error) {
    next(error);
  }
}
