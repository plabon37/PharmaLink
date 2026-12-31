import { apiRequest } from "./api";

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

/**
 * Frontend API / client helper: get cart. Used in: cart.controller.ts, cart.routes.ts, cart.service.ts, page.tsx.
 */
export function getCart() {
  return apiRequest<{ cart: CartState }>("/cart", {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: add to cart. Used in: cart.controller.ts, cart.routes.ts, cart.validation.ts, page.tsx.
 */
export function addToCart(payload: {
  medicineId: string;
  quantity: number;
  replaceCart?: boolean;
}) {
  return apiRequest<{ cart: CartState }>("/cart/items", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Frontend API / client helper: update cart item. Used in: cart.controller.ts, cart.routes.ts, cart.service.ts, cart.validation.ts.
 */
export function updateCartItem(medicineId: string, quantity: number) {
  return apiRequest<{ cart: CartState }>(`/cart/items/${medicineId}`, {
    method: "PATCH",
    body: JSON.stringify({ quantity }),
  });
}

/**
 * Frontend API / client helper: remove cart item. Used in: cart.controller.ts, cart.routes.ts, cart.service.ts, page.tsx.
 */
export function removeCartItem(medicineId: string) {
  return apiRequest<{ cart: CartState }>(`/cart/items/${medicineId}`, {
    method: "DELETE",
  });
}

/**
 * Frontend API / client helper: clear cart. Used in: cart.controller.ts, cart.routes.ts, cart.service.ts, page.tsx.
 */
export function clearCart() {
  return apiRequest<{ cart: CartState }>("/cart", {
    method: "DELETE",
  });
}
