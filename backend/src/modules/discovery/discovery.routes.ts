/**
 * Express route definitions for public pharmacy discovery and storefront browsing.
 */
import { Router } from "express";
import {
  getNearbyPharmaciesController,
  getPublicPharmacyDetailsController,
  getPublicPharmacyMedicinesController,
} from "./discovery.controller";

const discoveryRouter = Router();

// Public read-only endpoints for finding nearby pharmacies and viewing store catalogs.
discoveryRouter.get("/nearby", getNearbyPharmaciesController);
discoveryRouter.get("/:id", getPublicPharmacyDetailsController);
discoveryRouter.get("/:id/medicines", getPublicPharmacyMedicinesController);

export { discoveryRouter };
