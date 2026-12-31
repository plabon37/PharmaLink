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

cartRouter.use(optionalAuthenticate);

cartRouter.get("/", getCartController);
cartRouter.post("/items", addToCartController);
cartRouter.patch("/items/:medicineId", updateCartItemController);
cartRouter.delete("/items/:medicineId", removeCartItemController);
cartRouter.delete("/", clearCartController);

export { cartRouter };
