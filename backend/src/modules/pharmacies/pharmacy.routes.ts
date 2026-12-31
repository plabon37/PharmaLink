import { Router } from "express";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";
import { uploadPharmacyLogo } from "../../middleware/upload.middleware";
import { medicineRouter } from "../medicines/medicine.routes";
import {
  acceptPharmacyOrderController,
  cancelPharmacyOrderController,
  deliverPharmacyOrderController,
  listPharmacyOrdersController,
} from "../orders/order.controller";
import {
  getMyPharmacyController,
  getMyPharmacyDeliverySlabsController,
  getMyPharmacyOverviewController,
  getMyPharmacyReportsController,
  getMySubscriptionPlansController,
  renewMySubscriptionController,
  updateMyInventorySettingsController,
  updateMyPharmacyDeliverySlabsController,
  updateMyPharmacyLocationController,
  updateMyPharmacyLogoController,
  updateMyPharmacyOpenStatusController,
  updateMyPharmacyProfileController,
  updateMyPharmacyScheduleController,
} from "./pharmacy.controller";

const pharmacyRouter = Router();

pharmacyRouter.use(authenticate, authorizeRoles("pharmacy_owner"));

pharmacyRouter.get("/me", getMyPharmacyController);
pharmacyRouter.get("/me/overview", getMyPharmacyOverviewController);
pharmacyRouter.patch("/me/profile", updateMyPharmacyProfileController);
pharmacyRouter.post(
  "/me/logo",
  uploadPharmacyLogo.single("file"),
  updateMyPharmacyLogoController
);
pharmacyRouter.patch("/me/location", updateMyPharmacyLocationController);
pharmacyRouter.patch("/me/schedule", updateMyPharmacyScheduleController);
pharmacyRouter.patch("/me/open-status", updateMyPharmacyOpenStatusController);
pharmacyRouter.get("/me/delivery-slabs", getMyPharmacyDeliverySlabsController);
pharmacyRouter.patch(
  "/me/delivery-slabs",
  updateMyPharmacyDeliverySlabsController
);
pharmacyRouter.patch(
  "/me/inventory-settings",
  updateMyInventorySettingsController
);
pharmacyRouter.get("/me/reports", getMyPharmacyReportsController);
pharmacyRouter.get("/me/subscription-plans", getMySubscriptionPlansController);
pharmacyRouter.post("/me/subscription/renew", renewMySubscriptionController);

pharmacyRouter.use("/me/medicines", medicineRouter);

pharmacyRouter.get("/me/orders", listPharmacyOrdersController);
pharmacyRouter.patch("/me/orders/:id/accept", acceptPharmacyOrderController);
pharmacyRouter.patch("/me/orders/:id/cancel", cancelPharmacyOrderController);
pharmacyRouter.patch("/me/orders/:id/deliver", deliverPharmacyOrderController);

export { pharmacyRouter };
