// Express router for public pharmacy application onboarding, document uploads,
// status tracking, and rejected-application resubmission.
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

// Public subscription plans available during pharmacy registration.
pharmacyApplicationRouter.get(
  "/subscription-plans",
  getPublicSubscriptionPlansController
);

// Pre-submission Multer + Cloudinary uploads for store branding and regulatory licence.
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

// Application creation, credential-gated status check, and rejected-application resubmission.
pharmacyApplicationRouter.post("/", submitPharmacyApplicationController);
pharmacyApplicationRouter.post("/check-status", checkApplicationStatusController);
pharmacyApplicationRouter.patch(
  "/:id/resubmit",
  resubmitPharmacyApplicationController
);

export { pharmacyApplicationRouter };
