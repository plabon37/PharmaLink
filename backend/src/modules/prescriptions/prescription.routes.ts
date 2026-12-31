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

prescriptionRouter.use(authenticate, authorizeRoles("customer"));

prescriptionRouter.post(
  "/",
  uploadPharmacyLogo.single("file"),
  uploadPrescriptionController
);
prescriptionRouter.get("/me", listMyPrescriptionsController);
prescriptionRouter.post("/:id/retry", retryPrescriptionController);
prescriptionRouter.delete("/:id", deletePrescriptionController);

export { prescriptionRouter };
