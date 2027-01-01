/**
 * Admin Routes
 *
 * Defines Express endpoints mounted under the admin router.
 * All routes require an authenticated session with the "super_admin" role.
 */
import { Router } from "express";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";
import { uploadPharmacyLogo } from "../../middleware/upload.middleware";
import {
  approvePharmacyApplicationController,
  getAdminContentController,
  getAdminOverviewController,
  getAdminSubscriptionsController,
  getPharmacyApplicationDetailController,
  grantFreeMonthController,
  listActivityLogsController,
  listCustomersAdminController,
  listPharmacyApplicationsController,
  publishContentController,
  reactivateCustomerController,
  reactivatePharmacyController,
  rejectPharmacyApplicationController,
  saveContentDraftController,
  suspendCustomerController,
  suspendPharmacyController,
  uploadContentAssetController,
  updateSubscriptionPlansController,
} from "./admin.controller";

const adminRouter = Router();

// Enforce authentication and Super Admin role for every admin endpoint
adminRouter.use(authenticate, authorizeRoles("super_admin"));

// Dashboard overview metrics
adminRouter.get("/overview", getAdminOverviewController);

// Pharmacy onboarding applications and store lifecycle management
adminRouter.get("/pharmacy-applications", listPharmacyApplicationsController);
adminRouter.get(
  "/pharmacy-applications/:id",
  getPharmacyApplicationDetailController
);
adminRouter.patch(
  "/pharmacy-applications/:id/approve",
  approvePharmacyApplicationController
);
adminRouter.patch(
  "/pharmacy-applications/:id/reject",
  rejectPharmacyApplicationController
);
adminRouter.patch(
  "/pharmacy-applications/:id/suspend",
  suspendPharmacyController
);
adminRouter.patch(
  "/pharmacy-applications/:id/reactivate",
  reactivatePharmacyController
);
adminRouter.post(
  "/pharmacy-applications/:id/grant-free-month",
  grantFreeMonthController
);

// Customer directory and account status moderation
adminRouter.get("/customers", listCustomersAdminController);
adminRouter.patch("/customers/:id/suspend", suspendCustomerController);
adminRouter.patch("/customers/:id/reactivate", reactivateCustomerController);

// Admin audit log feed
adminRouter.get("/activity-logs", listActivityLogsController);

// Landing page CMS (draft preview, live publish, and image asset upload)
adminRouter.get("/content", getAdminContentController);
adminRouter.patch("/content/draft", saveContentDraftController);
adminRouter.post("/content/publish", publishContentController);
adminRouter.post(
  "/content/upload-asset",
  uploadPharmacyLogo.single("file"),
  uploadContentAssetController
);

// Platform subscription plans and revenue/payment tracking
adminRouter.get("/subscriptions", getAdminSubscriptionsController);
adminRouter.patch("/subscriptions/plans", updateSubscriptionPlansController);

export { adminRouter };
