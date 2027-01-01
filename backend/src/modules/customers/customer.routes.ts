/**
 * Express route definitions for authenticated customer profile and address management.
 */
import { Router } from "express";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";
import {
  createCustomerAddressController,
  deleteCustomerAddressController,
  getCustomerProfileController,
  listCustomerAddressesController,
  setDefaultCustomerAddressController,
  updateCustomerAddressController,
  updateCustomerProfileController,
} from "./customer.controller";

const customerRouter = Router();

// Require an authenticated customer session for all routes in this router.
customerRouter.use(authenticate, authorizeRoles("customer"));

// Customer profile endpoints.
customerRouter.get("/me", getCustomerProfileController);
customerRouter.patch("/me", updateCustomerProfileController);

// Customer delivery address book endpoints.
customerRouter.get("/me/addresses", listCustomerAddressesController);
customerRouter.post("/me/addresses", createCustomerAddressController);
customerRouter.patch("/me/addresses/:id", updateCustomerAddressController);
customerRouter.patch(
  "/me/addresses/:id/default",
  setDefaultCustomerAddressController
);
customerRouter.delete("/me/addresses/:id", deleteCustomerAddressController);

export { customerRouter };
