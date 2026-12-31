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

adminRouter.use(authenticate, authorizeRoles("super_admin"));

adminRouter.get("/overview", getAdminOverviewController);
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

adminRouter.get("/customers", listCustomersAdminController);
adminRouter.patch("/customers/:id/suspend", suspendCustomerController);
adminRouter.patch("/customers/:id/reactivate", reactivateCustomerController);

adminRouter.get("/activity-logs", listActivityLogsController);

adminRouter.get("/content", getAdminContentController);
adminRouter.patch("/content/draft", saveContentDraftController);
adminRouter.post("/content/publish", publishContentController);
adminRouter.post(
  "/content/upload-asset",
  uploadPharmacyLogo.single("file"),
  uploadContentAssetController
);

adminRouter.get("/subscriptions", getAdminSubscriptionsController);
adminRouter.patch("/subscriptions/plans", updateSubscriptionPlansController);

export { adminRouter };
