/**
 * Express router for authenticated pharmacy owner store management, medicines, orders, and subscriptions.
 */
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

// Guard all `/me` pharmacy endpoints for authenticated pharmacy owners only
pharmacyRouter.use(authenticate, authorizeRoles("pharmacy_owner"));

// Store profile, dashboard overview, logo, location, and schedule endpoints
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

// Delivery charge slabs, inventory alert thresholds, sales reports, and subscription renewal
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

// Nested medicine catalogue routes
pharmacyRouter.use("/me/medicines", medicineRouter);

// Pharmacy order fulfillment lifecycle routes
pharmacyRouter.get("/me/orders", listPharmacyOrdersController);
pharmacyRouter.patch("/me/orders/:id/accept", acceptPharmacyOrderController);
pharmacyRouter.patch("/me/orders/:id/cancel", cancelPharmacyOrderController);
pharmacyRouter.patch("/me/orders/:id/deliver", deliverPharmacyOrderController);

export { pharmacyRouter };
