/**
 * Public pharmacy discovery HTTP controllers for locating nearby stores,
 * reading storefront metadata, and browsing pharmacy medicine catalogs.
 */
import { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse";
import {
  findNearbyPharmacies,
  getPublicPharmacyDetails,
  getPublicPharmacyMedicines,
} from "./discovery.service";
import {
  nearbyPharmaciesQuerySchema,
  storeDetailQuerySchema,
  storeMedicinesQuerySchema,
} from "./discovery.validation";

/**
 * Express HTTP controller: get nearby pharmacies controller. Used in: discovery.routes.ts.
 */
export async function getNearbyPharmaciesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Parse customer coordinates from query string and return pharmacies within radius.
    const query = nearbyPharmaciesQuerySchema.parse(req.query);
    const result = await findNearbyPharmacies(query.lat, query.lng);
    sendSuccess(res, result, "Nearby pharmacies fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: get public pharmacy details controller. Used in: discovery.routes.ts.
 */
export async function getPublicPharmacyDetailsController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Parse optional coordinates to include distance and delivery fee estimates.
    const query = storeDetailQuerySchema.parse(req.query);
    const pharmacy = await getPublicPharmacyDetails(
      String(req.params.id),
      query
    );
    sendSuccess(res, { pharmacy }, "Pharmacy store details fetched.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: get public pharmacy medicines controller. Used in: discovery.routes.ts.
 */
export async function getPublicPharmacyMedicinesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Parse search/pagination query params and return non-expired store medicines.
    const query = storeMedicinesQuerySchema.parse(req.query);
    const result = await getPublicPharmacyMedicines(
      String(req.params.id),
      query
    );
    sendSuccess(res, result, "Store medicines fetched successfully.");
  } catch (error) {
    next(error);
  }
}
