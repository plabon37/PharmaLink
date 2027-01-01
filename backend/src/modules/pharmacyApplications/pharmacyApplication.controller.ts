// HTTP controllers for public pharmacy onboarding: subscription plan lookup,
// Cloudinary asset uploads (logo & licence), application submission, status checks, and resubmission.
import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { sendSuccess } from "../../utils/apiResponse";
import { uploadBufferToCloudinary } from "../../utils/cloudinary";
import { listSubscriptionPlans } from "../subscriptions/subscriptionPlan.service";
import {
  checkPharmacyApplicationStatus,
  resubmitPharmacyApplication,
  submitPharmacyApplication,
} from "./pharmacyApplication.service";
import {
  checkApplicationStatusSchema,
  resubmitPharmacyApplicationSchema,
  submitPharmacyApplicationSchema,
} from "./pharmacyApplication.validation";

// Fetches active subscription plans so prospective pharmacy owners can choose one during signup.
export async function getPublicSubscriptionPlansController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const plans = await listSubscriptionPlans();
    sendSuccess(res, { plans }, "Subscription plans fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: upload logo controller. Used in: pharmacyApplication.routes.ts.
 */
export async function uploadLogoController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Reject requests without a multipart file attached by Multer.
    if (!req.file) {
      throw new AppError("Please select a logo image file to upload.", 400);
    }

    // Stream the in-memory image buffer to Cloudinary under the pharmacy-logos folder.
    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: "pharmalink/pharmacy-logos",
      resourceType: "image",
    });

    sendSuccess(
      res,
      {
        url: uploaded.url,
        publicId: uploaded.publicId,
        mimeType: req.file.mimetype,
      },
      "Pharmacy logo uploaded successfully.",
      201
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: upload licence controller. Used in: pharmacyApplication.routes.ts.
 */
export async function uploadLicenceController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.file) {
      throw new AppError(
        "Please select a licence image or PDF file to upload.",
        400
      );
    }

    // PDFs must be stored as Cloudinary "raw" resources, whereas image formats use "image".
    const resourceType =
      req.file.mimetype === "application/pdf" ? "raw" : "image";

    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: "pharmalink/pharmacy-licences",
      resourceType,
    });

    sendSuccess(
      res,
      {
        url: uploaded.url,
        publicId: uploaded.publicId,
        mimeType: req.file.mimetype,
      },
      "Pharmacy licence uploaded successfully.",
      201
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: submit pharmacy application controller. Used in: pharmacyApplication.routes.ts.
 */
export async function submitPharmacyApplicationController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate payload against Zod schema before creating the owner account and application.
    const body = submitPharmacyApplicationSchema.parse(req.body);
    const application = await submitPharmacyApplication(body);

    sendSuccess(
      res,
      { application },
      "Pharmacy application submitted successfully and is pending Super Admin review.",
      201
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: check application status controller. Used in: pharmacyApplication.routes.ts.
 */
export async function checkApplicationStatusController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Authenticate using email + password because unapproved owners do not have an active session token yet.
    const body = checkApplicationStatusSchema.parse(req.body);
    const application = await checkPharmacyApplicationStatus(
      body.email,
      body.password
    );
    sendSuccess(res, { application }, "Application status fetched.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: resubmit pharmacy application controller. Used in: pharmacyApplication.routes.ts.
 */
export async function resubmitPharmacyApplicationController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate updated application fields and owner credentials, then re-queue the rejected application.
    const body = resubmitPharmacyApplicationSchema.parse(req.body);
    const application = await resubmitPharmacyApplication(
      String(req.params.id),
      body
    );
    sendSuccess(
      res,
      { application },
      "Application updated and resubmitted for Super Admin review."
    );
  } catch (error) {
    next(error);
  }
}
