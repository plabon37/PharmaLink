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

customerRouter.use(authenticate, authorizeRoles("customer"));

customerRouter.get("/me", getCustomerProfileController);
customerRouter.patch("/me", updateCustomerProfileController);

customerRouter.get("/me/addresses", listCustomerAddressesController);
customerRouter.post("/me/addresses", createCustomerAddressController);
customerRouter.patch("/me/addresses/:id", updateCustomerAddressController);
customerRouter.patch(
  "/me/addresses/:id/default",
  setDefaultCustomerAddressController
);
customerRouter.delete("/me/addresses/:id", deleteCustomerAddressController);

export { customerRouter };
