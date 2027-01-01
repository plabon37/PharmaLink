/**
 * Express HTTP request handlers for pharmacy medicine catalogue management and inventory alerts.
 */
import { NextFunction, Request, Response } from "express";
import { AppError } from "../../utils/AppError";
import { sendSuccess } from "../../utils/apiResponse";
import {
  createPharmacyMedicine,
  deletePharmacyMedicine,
  getPharmacyInventoryAlerts,
  listPharmacyMedicines,
  updatePharmacyMedicine,
  uploadMedicineImage,
} from "./medicine.service";
import {
  createMedicineSchema,
  listMedicinesQuerySchema,
  updateMedicineSchema,
  updatePriceSchema,
  updateStockSchema,
} from "./medicine.validation";

/**
 * Express HTTP controller: upload medicine image controller. Used in: medicine.routes.ts.
 */
export async function uploadMedicineImageController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Reject requests missing a multipart image file
    if (!req.file) {
      throw new AppError("Please select a medicine image to upload.", 400);
    }
    // Stream the in-memory image buffer to Cloudinary
    const uploaded = await uploadMedicineImage(req.file.buffer);
    sendSuccess(
      res,
      uploaded,
      "Medicine image uploaded successfully.",
      201
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: list pharmacy medicines controller. Used in: medicine.routes.ts.
 */
export async function listPharmacyMedicinesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate search and pagination query parameters before querying
    const query = listMedicinesQuerySchema.parse(req.query);
    const result = await listPharmacyMedicines(req.user!.id, query);
    sendSuccess(res, result, "Medicines fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: create pharmacy medicine controller. Used in: medicine.routes.ts.
 */
export async function createPharmacyMedicineController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate incoming medicine fields and persist for the owner's pharmacy
    const body = createMedicineSchema.parse(req.body);
    const medicine = await createPharmacyMedicine(req.user!.id, body);
    sendSuccess(res, { medicine }, "Medicine added successfully.", 201);
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update pharmacy medicine controller. Used in: medicine.routes.ts.
 */
export async function updatePharmacyMedicineController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Apply partial field updates to an existing catalogue medicine
    const body = updateMedicineSchema.parse(req.body);
    const medicine = await updatePharmacyMedicine(
      req.user!.id,
      String(req.params.id),
      body
    );
    sendSuccess(res, { medicine }, "Medicine updated successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update pharmacy medicine stock controller. Used in: medicine.routes.ts.
 */
export async function updatePharmacyMedicineStockController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate and update only the stock quantity for quick inventory adjustments
    const body = updateStockSchema.parse(req.body);
    const medicine = await updatePharmacyMedicine(
      req.user!.id,
      String(req.params.id),
      { stockQty: body.stockQty }
    );
    sendSuccess(res, { medicine }, "Medicine stock updated.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update pharmacy medicine price controller. Used in: medicine.routes.ts.
 */
export async function updatePharmacyMedicinePriceController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate and update only the unit price
    const body = updatePriceSchema.parse(req.body);
    const medicine = await updatePharmacyMedicine(
      req.user!.id,
      String(req.params.id),
      { price: body.price }
    );
    sendSuccess(res, { medicine }, "Medicine price updated.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: delete pharmacy medicine controller. Used in: medicine.routes.ts.
 */
export async function deletePharmacyMedicineController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Soft-delete the medicine from the active catalogue
    const result = await deletePharmacyMedicine(
      req.user!.id,
      String(req.params.id)
    );
    sendSuccess(res, result, "Medicine removed from catalogue.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: get pharmacy inventory alerts controller. Used in: medicine.routes.ts.
 */
export async function getPharmacyInventoryAlertsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Fetch low-stock, expiring-soon, and expired medicine buckets
    const alerts = await getPharmacyInventoryAlerts(req.user!.id);
    sendSuccess(res, alerts, "Inventory alerts fetched successfully.");
  } catch (error) {
    next(error);
  }
}
