import { Router } from "express";
import {
  uploadPharmacyLicence,
  uploadPharmacyLogo,
} from "../../middleware/upload.middleware";
import {
  checkApplicationStatusController,
  getPublicSubscriptionPlansController,
  resubmitPharmacyApplicationController,
  submitPharmacyApplicationController,
  uploadLicenceController,
  uploadLogoController,
} from "./pharmacyApplication.controller";

const pharmacyApplicationRouter = Router();

pharmacyApplicationRouter.get(
  "/subscription-plans",
  getPublicSubscriptionPlansController
);

pharmacyApplicationRouter.post(
  "/upload-logo",
  uploadPharmacyLogo.single("file"),
  uploadLogoController
);

pharmacyApplicationRouter.post(
  "/upload-licence",
  uploadPharmacyLicence.single("file"),
  uploadLicenceController
);

pharmacyApplicationRouter.post("/", submitPharmacyApplicationController);
pharmacyApplicationRouter.post("/check-status", checkApplicationStatusController);
pharmacyApplicationRouter.patch(
  "/:id/resubmit",
  resubmitPharmacyApplicationController
);

export { pharmacyApplicationRouter };
