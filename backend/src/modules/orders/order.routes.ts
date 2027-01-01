/**
 * Express router for customer-facing order placement and management endpoints.
 */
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

// Restrict all customer order routes to authenticated customer accounts
orderRouter.use(authenticate, authorizeRoles("customer"));

// Sandbox SSLCommerz demo checkout flow
orderRouter.post("/sslcommerz/init", initSslCommerzDemoController);
orderRouter.post("/sslcommerz/complete", completeSslCommerzDemoController);

// Customer order history and cancellation
orderRouter.get("/me", listCustomerOrdersController);
orderRouter.patch("/:id/cancel", cancelCustomerOrderController);

export { orderRouter };
