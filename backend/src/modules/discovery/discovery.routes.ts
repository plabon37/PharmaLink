import { Router } from "express";
import {
  getNearbyPharmaciesController,
  getPublicPharmacyDetailsController,
  getPublicPharmacyMedicinesController,
} from "./discovery.controller";

const discoveryRouter = Router();

discoveryRouter.get("/nearby", getNearbyPharmaciesController);
discoveryRouter.get("/:id", getPublicPharmacyDetailsController);
discoveryRouter.get("/:id/medicines", getPublicPharmacyMedicinesController);

export { discoveryRouter };
