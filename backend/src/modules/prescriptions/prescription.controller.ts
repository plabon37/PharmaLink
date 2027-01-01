// HTTP controllers for customer prescription uploads, history listing, AI re-analysis retries, and deletion.
import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { sendSuccess } from "../../utils/apiResponse";
import {
  deleteMyPrescription,
  listMyPrescriptions,
  retryPrescriptionAnalysis,
  uploadAndAnalyzePrescription,
} from "./prescription.service";

/**
 * Express HTTP controller: upload prescription controller. Used in: prescription.routes.ts.
 */
export async function uploadPrescriptionController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.file) {
      throw new AppError("Please select a prescription image to upload.", 400);
    }

    // Optional reference to a previously declined/errored upload that this upload replaces.
    const previousAttemptId =
      typeof req.body?.previousAttemptId === "string"
        ? req.body.previousAttemptId
        : undefined;

    const prescription = await uploadAndAnalyzePrescription(
      req.user!.id,
      req.file,
      previousAttemptId
    );

    sendSuccess(
      res,
      { prescription },
      "Prescription processed.",
      201
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: list my prescriptions controller. Used in: prescription.routes.ts.
 */
export async function listMyPrescriptionsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Scope query to the authenticated customer's user ID.
    const prescriptions = await listMyPrescriptions(req.user!.id);
    sendSuccess(
      res,
      { prescriptions },
      "Prescription history fetched successfully."
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: retry prescription controller. Used in: prescription.routes.ts.
 */
export async function retryPrescriptionController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Re-runs Gemini doctor-name detection on an already uploaded prescription image.
    const prescription = await retryPrescriptionAnalysis(
      req.user!.id,
      String(req.params.id)
    );
    sendSuccess(res, { prescription }, "Prescription re-analyzed.");
  } catch (error) {
    next(error);
  }
}

// Deletes a customer-owned prescription record from their saved history.
export async function deletePrescriptionController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await deleteMyPrescription(
      req.user!.id,
      String(req.params.id)
    );
    sendSuccess(res, result, "Prescription deleted successfully.");
  } catch (error) {
    next(error);
  }
}
