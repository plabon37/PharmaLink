/**
 * Shopping cart API client helpers for reading and mutating the customer's
 * active single-pharmacy cart, while keeping navbar cart badges synchronized.
 */
import { apiRequest } from "./api";

// ---------------------------------------------------------------------------
// Cart Types
// ---------------------------------------------------------------------------

export interface CartMedicineItem {
  medicineId: string;
  name: string;
  genericName: string;
  strength: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  remainingStock?: number;
  maxStock: number;
  prescriptionRequired: boolean;
  lineTotal: number;
}

export interface CartState {
  pharmacy: {
    id: string;
    name: string;
    logoUrl: string;
    address: string;
    operationalStatus: {
      isOpen: boolean;
      label: "Open" | "Closed";
      reason: string;
    };
  } | null;
  items: CartMedicineItem[];
  subtotal: number;
  totalItems: number;
  requiresPrescription: boolean;
}

// ---------------------------------------------------------------------------
// Cart Endpoints & Event Broadcast
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: get cart. Used in: cart.controller.ts, cart.routes.ts, cart.service.ts, page.tsx.
 */
export function getCart() {
  return apiRequest<{ cart: CartState }>("/cart", {
    method: "GET",
  });
}

/**
 * Broadcasts updated cart item count so navbar indicators refresh immediately.
 */
function dispatchCartCount(totalItems: number) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("pharmalink:cart-updated", { detail: { totalItems } })
    );
  }
}

/**
 * Frontend API / client helper: add to cart. Used in: cart.controller.ts, cart.routes.ts, cart.validation.ts, page.tsx.
 */
export async function addToCart(payload: {
  medicineId: string;
  quantity: number;
  replaceCart?: boolean;
}) {
  const res = await apiRequest<{ cart: CartState }>("/cart/items", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  dispatchCartCount(res.data.cart.totalItems);
  return res;
}

/**
 * Frontend API / client helper: update cart item. Used in: cart.controller.ts, cart.routes.ts, cart.service.ts, cart.validation.ts.
 */
export async function updateCartItem(medicineId: string, quantity: number) {
  const res = await apiRequest<{ cart: CartState }>(
    `/cart/items/${medicineId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    }
  );
  dispatchCartCount(res.data.cart.totalItems);
  return res;
}

/**
 * Frontend API / client helper: remove cart item. Used in: cart.controller.ts, cart.routes.ts, cart.service.ts, page.tsx.
 */
export async function removeCartItem(medicineId: string) {
  const res = await apiRequest<{ cart: CartState }>(
    `/cart/items/${medicineId}`,
    {
      method: "DELETE",
    }
  );
  dispatchCartCount(res.data.cart.totalItems);
  return res;
}

/**
 * Frontend API / client helper: clear cart. Used in: cart.controller.ts, cart.routes.ts, cart.service.ts, page.tsx.
 */
export async function clearCart() {
  const res = await apiRequest<{ cart: CartState }>("/cart", {
    method: "DELETE",
  });
  dispatchCartCount(0);
  return res;
}
