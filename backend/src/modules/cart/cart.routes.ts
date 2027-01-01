/**
 * Express route definitions for shopping cart endpoints.
 * Uses optional authentication so both guest shoppers and signed-in customers can manage carts.
 */
import { Router } from "express";
import { optionalAuthenticate } from "../../middleware/auth.middleware";
import {
  addToCartController,
  clearCartController,
  getCartController,
  removeCartItemController,
  updateCartItemController,
} from "./cart.controller";

const cartRouter = Router();

// Attach req.user when a valid JWT is present without blocking anonymous guests.
cartRouter.use(optionalAuthenticate);

// Cart CRUD routes.
cartRouter.get("/", getCartController);
cartRouter.post("/items", addToCartController);
cartRouter.patch("/items/:medicineId", updateCartItemController);
cartRouter.delete("/items/:medicineId", removeCartItemController);
cartRouter.delete("/", clearCartController);

export { cartRouter };
