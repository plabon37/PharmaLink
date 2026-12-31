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

medicineRouter.post(
  "/upload-image",
  uploadPharmacyLogo.single("file"),
  uploadMedicineImageController
);

medicineRouter.get("/alerts", getPharmacyInventoryAlertsController);
medicineRouter.get("/", listPharmacyMedicinesController);
medicineRouter.post("/", createPharmacyMedicineController);
medicineRouter.patch("/:id", updatePharmacyMedicineController);
medicineRouter.patch("/:id/stock", updatePharmacyMedicineStockController);
medicineRouter.patch("/:id/price", updatePharmacyMedicinePriceController);
medicineRouter.delete("/:id", deletePharmacyMedicineController);

export { medicineRouter };
