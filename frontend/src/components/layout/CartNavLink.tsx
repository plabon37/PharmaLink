/**
 * Navbar cart link and custom window event broadcaster for syncing live item counts.
 */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { getCart } from "@/lib/cartApi";

export const CART_UPDATED_EVENT = "pharmalink:cart-updated";

/**
 * Dispatches a custom DOM event to update all mounted CartNavLink badges.
 */
export function notifyCartUpdated(totalItems?: number) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(CART_UPDATED_EVENT, { detail: { totalItems } })
  );
}

/**
 * Shared navbar Cart link with live item count indicator.
 * Shows an indicator badge only when totalItems > 0.
 */
export function CartNavLink() {
  const [totalItems, setTotalItems] = useState(0);

  // Load initial cart count and subscribe to cross-component cart update events
  useEffect(() => {
    let active = true;

    const refreshCartCount = () => {
      getCart()
        .then((res) => {
          if (active) {
            setTotalItems(res.data.cart.totalItems);
          }
        })
        .catch(() => {
          if (active) setTotalItems(0);
        });
    };

    refreshCartCount();

    const handleCartUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ totalItems?: number }>;
      // Use pushed totalItems directly when provided, otherwise re-fetch from API
      if (typeof custom.detail?.totalItems === "number") {
        setTotalItems(custom.detail.totalItems);
      } else {
        refreshCartCount();
      }
    };

    window.addEventListener(CART_UPDATED_EVENT, handleCartUpdated);
    return () => {
      active = false;
      window.removeEventListener(CART_UPDATED_EVENT, handleCartUpdated);
    };
  }, []);

  return (
    <Link
      href="/cart"
      className="relative inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
      aria-label={totalItems > 0 ? `Cart (${totalItems} items)` : "Cart"}
    >
      <svg
        className="h-4 w-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"
        />
      </svg>
      <span className="hidden sm:inline">Cart</span>
      {totalItems > 0 && (
        <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
          {totalItems}
        </span>
      )}
    </Link>
  );
}
