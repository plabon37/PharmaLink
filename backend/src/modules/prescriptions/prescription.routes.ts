// Express router for customer-only prescription endpoints (upload, list, retry AI check, delete).
import { Router } from "express";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";
import { uploadPharmacyLogo } from "../../middleware/upload.middleware";
import {
  deletePrescriptionController,
  listMyPrescriptionsController,
  retryPrescriptionController,
  uploadPrescriptionController,
} from "./prescription.controller";

const prescriptionRouter = Router();

// All prescription endpoints require an authenticated customer account.
prescriptionRouter.use(authenticate, authorizeRoles("customer"));

// Upload a prescription image (reuses the image Multer config), list history, retry AI, or delete.
prescriptionRouter.post(
  "/",
  uploadPharmacyLogo.single("file"),
  uploadPrescriptionController
);
prescriptionRouter.get("/me", listMyPrescriptionsController);
prescriptionRouter.post("/:id/retry", retryPrescriptionController);
prescriptionRouter.delete("/:id", deletePrescriptionController);

export { prescriptionRouter };
