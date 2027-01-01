/**
 * Express route definitions for customer checkout preview endpoints.
 */
import { Router } from "express";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";
import { checkoutSummaryController } from "./checkout.controller";

const checkoutRouter = Router();

// Restrict all checkout endpoints to authenticated customer accounts.
checkoutRouter.use(authenticate, authorizeRoles("customer"));

// Calculate checkout summary (items, delivery fee, and prescription readiness).
checkoutRouter.post("/summary", checkoutSummaryController);

export { checkoutRouter };
