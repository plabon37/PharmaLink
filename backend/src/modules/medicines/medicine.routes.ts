/**
 * Express router for pharmacy medicine catalogue management.
 * Mounted under `/api/pharmacies/me/medicines` (already guarded by pharmacy_owner auth).
 */
import { Router } from "express";
import { uploadPharmacyLogo } from "../../middleware/upload.middleware";
import {
  createPharmacyMedicineController,
  deletePharmacyMedicineController,
  getPharmacyInventoryAlertsController,
  listPharmacyMedicinesController,
  uploadMedicineImageController,
  updatePharmacyMedicineController,
  updatePharmacyMedicinePriceController,
  updatePharmacyMedicineStockController,
} from "./medicine.controller";

const medicineRouter = Router();

// Image upload endpoint using multer memory buffer middleware
medicineRouter.post(
  "/upload-image",
  uploadPharmacyLogo.single("file"),
  uploadMedicineImageController
);

// Inventory alerts and CRUD endpoints for the authenticated pharmacy's catalogue
medicineRouter.get("/alerts", getPharmacyInventoryAlertsController);
medicineRouter.get("/", listPharmacyMedicinesController);
medicineRouter.post("/", createPharmacyMedicineController);
medicineRouter.patch("/:id", updatePharmacyMedicineController);
medicineRouter.patch("/:id/stock", updatePharmacyMedicineStockController);
medicineRouter.patch("/:id/price", updatePharmacyMedicinePriceController);
medicineRouter.delete("/:id", deletePharmacyMedicineController);

export { medicineRouter };
