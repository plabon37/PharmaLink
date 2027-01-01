/**
 * Cart HTTP controllers for both authenticated customers and anonymous guests.
 * Resolves the cart owner from the authenticated user or guest cookie and delegates
 * cart operations to the cart service.
 */
import crypto from "crypto";
import { NextFunction, Request, Response } from "express";
import { env } from "../../config/env";
import { sendSuccess } from "../../utils/apiResponse";
import {
  CartOwnerIdentity,
  addItemToCart,
  clearCartForOwner,
  getCartForOwner,
  removeCartItem,
  updateCartItemQuantity,
} from "./cart.service";
import { addToCartSchema, updateCartItemSchema } from "./cart.validation";

// Cookie key used to track anonymous guest carts across requests.
export const GUEST_CART_COOKIE_NAME = "pharmalink_cart_id";

/**
 * Express HTTP controller: resolve cart owner.
 */
function resolveCartOwner(
  req: Request,
  res: Response,
  createGuestIfMissing: boolean
): CartOwnerIdentity {
  // Prefer authenticated customer identity when logged in as a customer.
  if (req.user && req.user.role === "customer") {
    return { customerId: req.user.id };
  }

  // Fall back to existing guest cookie or issue a new one on write actions.
  let guestKey = req.cookies?.[GUEST_CART_COOKIE_NAME] as string | undefined;
  if (!guestKey && createGuestIfMissing) {
    guestKey = crypto.randomUUID();
    const isProd = env.NODE_ENV === "production";
    res.cookie(GUEST_CART_COOKIE_NAME, guestKey, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      maxAge: 30 * 24 * 60 * 60 * 1000,
      path: "/",
    });
  }

  return { guestKey };
}

/**
 * Express HTTP controller: get cart controller. Used in: cart.routes.ts.
 */
export async function getCartController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Do not create a guest cookie on read-only cart fetches.
    const owner = resolveCartOwner(req, res, false);
    const cart = await getCartForOwner(owner);
    sendSuccess(res, { cart }, "Cart fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: add to cart controller. Used in: cart.routes.ts.
 */
export async function addToCartController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate payload and ensure a guest cart cookie exists if unauthenticated.
    const body = addToCartSchema.parse(req.body);
    const owner = resolveCartOwner(req, res, true);
    const cart = await addItemToCart(owner, body);
    sendSuccess(res, { cart }, "Item added to cart.", 201);
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update cart item controller. Used in: cart.routes.ts.
 */
export async function updateCartItemController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate target quantity and update the item for the resolved cart owner.
    const body = updateCartItemSchema.parse(req.body);
    const owner = resolveCartOwner(req, res, false);
    const cart = await updateCartItemQuantity(
      owner,
      String(req.params.medicineId),
      body.quantity
    );
    sendSuccess(res, { cart }, "Cart updated.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: remove cart item controller. Used in: cart.routes.ts.
 */
export async function removeCartItemController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Remove the specified medicine line item and restore its reserved stock.
    const owner = resolveCartOwner(req, res, false);
    const cart = await removeCartItem(owner, String(req.params.medicineId));
    sendSuccess(res, { cart }, "Item removed from cart.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: clear cart controller. Used in: cart.routes.ts.
 */
export async function clearCartController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Empty the cart for the resolved owner and release any reserved inventory.
    const owner = resolveCartOwner(req, res, false);
    const cart = await clearCartForOwner(owner);
    sendSuccess(res, { cart }, "Cart cleared.");
  } catch (error) {
    next(error);
  }
}
