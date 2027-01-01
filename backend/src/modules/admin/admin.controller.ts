/**
 * Admin HTTP Controllers
 *
 * Handles Super Admin HTTP requests: validates query/body payloads with Zod,
 * delegates business logic to admin and subscription services, and formats API responses.
 */
import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { sendSuccess } from "../../utils/apiResponse";
import {
  approvePharmacyApplication,
  getAdminOverview,
  getAdminSubscriptionsDashboard,
  getAdminWebsiteContent,
  getPharmacyApplicationById,
  listActivityLogs,
  listCustomersForAdmin,
  listPharmacyApplications,
  publishWebsiteContent,
  reactivatePharmacyByApplication,
  rejectPharmacyApplication,
  saveWebsiteContentDraft,
  setCustomerAccountStatus,
  suspendPharmacyByApplication,
  uploadWebsiteContentAsset,
} from "./admin.service";
import { grantFreeMonthToPharmacy } from "../subscriptions/subscriptionLifecycle.service";
import { updateSubscriptionPlanPrices } from "../subscriptions/subscriptionPlan.service";
import {
  listApplicationsQuerySchema,
  listCustomersQuerySchema,
  listLogsQuerySchema,
  rejectApplicationSchema,
  updateContentDraftSchema,
  updateSubscriptionPlansSchema,
} from "./admin.validation";

// --- Dashboard Overview ---

/**
 * Express HTTP controller: get admin overview controller. Used in: admin.routes.ts.
 */
export async function getAdminOverviewController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const overview = await getAdminOverview();
    sendSuccess(res, { overview }, "Admin overview fetched successfully.");
  } catch (error) {
    next(error);
  }
}

// --- Pharmacy Applications & Store Lifecycle ---

/**
 * Express HTTP controller: list pharmacy applications controller. Used in: admin.routes.ts.
 */
export async function listPharmacyApplicationsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Parse and apply defaults for status filter and pagination query params
    const query = listApplicationsQuerySchema.parse(req.query);
    const result = await listPharmacyApplications(query);
    sendSuccess(
      res,
      result,
      "Pharmacy applications fetched successfully."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: get pharmacy application detail controller. Used in: admin.routes.ts.
 */
export async function getPharmacyApplicationDetailController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const application = await getPharmacyApplicationById(
      String(req.params.id)
    );
    sendSuccess(
      res,
      { application },
      "Pharmacy application details fetched."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: approve pharmacy application controller. Used in: admin.routes.ts.
 */
export async function approvePharmacyApplicationController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const application = await approvePharmacyApplication(
      String(req.params.id),
      req.user!.id
    );
    sendSuccess(
      res,
      { application },
      "Pharmacy application approved successfully."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: reject pharmacy application controller. Used in: admin.routes.ts.
 */
export async function rejectPharmacyApplicationController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate the rejection reason before updating application status
    const body = rejectApplicationSchema.parse(req.body);
    const application = await rejectPharmacyApplication(
      String(req.params.id),
      req.user!.id,
      body.reason
    );
    sendSuccess(
      res,
      { application },
      "Pharmacy application rejected."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: suspend pharmacy controller. Used in: admin.routes.ts.
 */
export async function suspendPharmacyController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const application = await suspendPharmacyByApplication(
      String(req.params.id),
      req.user!.id
    );
    sendSuccess(res, { application }, "Pharmacy suspended successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: reactivate pharmacy controller. Used in: admin.routes.ts.
 */
export async function reactivatePharmacyController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const application = await reactivatePharmacyByApplication(
      String(req.params.id),
      req.user!.id
    );
    sendSuccess(res, { application }, "Pharmacy reactivated successfully.");
  } catch (error) {
    next(error);
  }
}

// --- Customer Management ---

/**
 * Express HTTP controller: list customers admin controller. Used in: admin.routes.ts.
 */
export async function listCustomersAdminController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = listCustomersQuerySchema.parse(req.query);
    const result = await listCustomersForAdmin(query);
    sendSuccess(res, result, "Customers fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: suspend customer controller. Used in: admin.routes.ts.
 */
export async function suspendCustomerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customer = await setCustomerAccountStatus(
      String(req.params.id),
      req.user!.id,
      "suspended"
    );
    sendSuccess(res, { customer }, "Customer account suspended.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: reactivate customer controller. Used in: admin.routes.ts.
 */
export async function reactivateCustomerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const customer = await setCustomerAccountStatus(
      String(req.params.id),
      req.user!.id,
      "active"
    );
    sendSuccess(res, { customer }, "Customer account reactivated.");
  } catch (error) {
    next(error);
  }
}

// --- Activity Logs ---

/**
 * Express HTTP controller: list activity logs controller. Used in: admin.routes.ts.
 */
export async function listActivityLogsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = listLogsQuerySchema.parse(req.query);
    const result = await listActivityLogs(query.page, query.limit);
    sendSuccess(res, result, "Activity logs fetched successfully.");
  } catch (error) {
    next(error);
  }
}

// --- Website Content Management (CMS) ---

/**
 * Express HTTP controller: get admin content controller. Used in: admin.routes.ts.
 */
export async function getAdminContentController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const content = await getAdminWebsiteContent();
    sendSuccess(res, content, "Website content fetched.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: save content draft controller. Used in: admin.routes.ts.
 */
export async function saveContentDraftController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = updateContentDraftSchema.parse(req.body);
    const content = await saveWebsiteContentDraft(body);
    sendSuccess(res, content, "Website content draft saved.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: publish content controller. Used in: admin.routes.ts.
 */
export async function publishContentController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const content = await publishWebsiteContent();
    sendSuccess(res, content, "Website content published live.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: upload content asset controller. Used in: admin.routes.ts.
 */
export async function uploadContentAssetController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Require a multipart image buffer from multer before uploading to Cloudinary
    if (!req.file) {
      throw new AppError("Please select an image file to upload.", 400);
    }
    const result = await uploadWebsiteContentAsset(req.file.buffer);
    sendSuccess(res, result, "Website asset uploaded.", 201);
  } catch (error) {
    next(error);
  }
}

// --- Subscription Plans & Grants ---

/**
 * Express HTTP controller: get admin subscriptions controller. Used in: admin.routes.ts.
 */
export async function getAdminSubscriptionsController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const data = await getAdminSubscriptionsDashboard();
    sendSuccess(res, data, "Admin subscriptions fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update subscription plans controller. Used in: admin.routes.ts.
 */
export async function updateSubscriptionPlansController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = updateSubscriptionPlansSchema.parse(req.body);
    const plans = await updateSubscriptionPlanPrices(req.user!.id, body);
    sendSuccess(res, { plans }, "Subscription plan prices updated successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: grant free month controller. Used in: admin.routes.ts.
 */
export async function grantFreeMonthController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await grantFreeMonthToPharmacy(
      String(req.params.id),
      req.user!.id
    );
    sendSuccess(
      res,
      result,
      `1 Month Free subscription granted to ${result.pharmacyName}.`
    );
  } catch (error) {
    next(error);
  }
}
