import { Router } from "express";
import {
  authenticate,
  authorizeRoles,
} from "../../middleware/auth.middleware";
import { checkoutSummaryController } from "./checkout.controller";

const checkoutRouter = Router();

checkoutRouter.use(authenticate, authorizeRoles("customer"));

checkoutRouter.post("/summary", checkoutSummaryController);

export { checkoutRouter };
