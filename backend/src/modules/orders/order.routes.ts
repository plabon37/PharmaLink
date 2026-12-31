import { Router } from "express";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";
import {
  cancelCustomerOrderController,
  completeSslCommerzDemoController,
  initSslCommerzDemoController,
  listCustomerOrdersController,
} from "./order.controller";

const orderRouter = Router();

orderRouter.use(authenticate, authorizeRoles("customer"));

orderRouter.post("/sslcommerz/init", initSslCommerzDemoController);
orderRouter.post("/sslcommerz/complete", completeSslCommerzDemoController);

orderRouter.get("/me", listCustomerOrdersController);
orderRouter.patch("/:id/cancel", cancelCustomerOrderController);

export { orderRouter };
