"use client";

// Customer cart page: displays items for the active pharmacy, supports optimistic quantity edits,
// item removal/clearing, and gates checkout behind customer authentication.
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { Button } from "@/components/ui/Button";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
} from "@/components/ui/Feedback";
import { ApiClientError } from "@/lib/api";
import { getCurrentUser } from "@/lib/authApi";
import {
  CartState,
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from "@/lib/cartApi";

/**
 * Next.js page component: cart page.
 */
export default function CartPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyMedId, setBusyMedId] = useState<string | null>(null);
  // Temporary raw input strings keyed by medicineId while user types into quantity box
  const [draftQuantities, setDraftQuantities] = useState<Record<string, string>>(
    {}
  );
  const [checkingOut, setCheckingOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadCart = useCallback(async () => {
    const res = await getCart();
    setCart(res.data.cart);
  }, []);

  // Fetch initial cart state on mount
  useEffect(() => {
    let active = true;
    getCart()
      .then((res) => {
        if (!active) return;
        setCart(res.data.cart);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError ? err.message : "Failed to load cart."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Optimistically update item quantity and subtotal, rolling back if server update fails
  const handleQuantityChange = async (medicineId: string, nextQty: number) => {
    const previousCart = cart;
    setErrorMessage(null);

    if (cart) {
      const updatedItems = cart.items.map((it) => {
        if (it.medicineId !== medicineId) return it;
        const clampedQty = Math.max(1, Math.min(it.maxStock, nextQty));
        return {
          ...it,
          quantity: clampedQty,
          remainingStock: Math.max(0, it.maxStock - clampedQty),
          lineTotal: Number((it.unitPrice * clampedQty).toFixed(2)),
        };
      });
      const nextSubtotal = Number(
        updatedItems.reduce((sum, it) => sum + it.lineTotal, 0).toFixed(2)
      );
      const nextTotalItems = updatedItems.reduce(
        (sum, it) => sum + it.quantity,
        0
      );
      setCart({
        ...cart,
        items: updatedItems,
        subtotal: nextSubtotal,
        totalItems: nextTotalItems,
      });
    }

    setBusyMedId(medicineId);
    try {
      const res = await updateCartItem(medicineId, nextQty);
      setCart(res.data.cart);
    } catch (err) {
      if (previousCart) {
        setCart(previousCart);
      }
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to update item."
      );
    } finally {
      setBusyMedId(null);
    }
  };

  // Validate typed quantity on blur or Enter and clamp to available stock
  const commitDraftQuantity = (
    item: CartState["items"][number],
    rawValue?: string
  ) => {
    const raw = rawValue ?? draftQuantities[item.medicineId];
    if (raw === undefined) return;

    setDraftQuantities((prev) => {
      const next = { ...prev };
      delete next[item.medicineId];
      return next;
    });

    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 1) {
      setErrorMessage(
        "Quantity must be at least 1. Use Remove to delete the item."
      );
      return;
    }

    const targetQty = parsed > item.maxStock ? item.maxStock : parsed;
    if (parsed > item.maxStock) {
      setErrorMessage(
        `Only ${item.maxStock} total unit(s) available in stock for "${item.name}". Adjusted to ${item.maxStock}.`
      );
    } else {
      setErrorMessage(null);
    }

    if (targetQty !== item.quantity) {
      void handleQuantityChange(item.medicineId, targetQty);
    }
  };

  // Remove a single medicine line from cart
  const handleRemove = async (medicineId: string) => {
    setBusyMedId(medicineId);
    setErrorMessage(null);
    try {
      const res = await removeCartItem(medicineId);
      setCart(res.data.cart);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to remove item."
      );
    } finally {
      setBusyMedId(null);
    }
  };

  // Empty the entire cart
  const handleClear = async () => {
    setErrorMessage(null);
    try {
      const res = await clearCart();
      setCart(res.data.cart);
    } catch {
      await loadCart();
    }
  };

  // Verify customer role before entering checkout; redirect guests to login
  const handleProceedToCheckout = async () => {
    setCheckingOut(true);
    setErrorMessage(null);
    try {
      const res = await getCurrentUser();
      if (res.data.user.role !== "customer") {
        setErrorMessage("Please sign in with a customer account to checkout.");
        return;
      }
      router.push("/checkout");
    } catch {
      router.push("/login?redirect=/checkout");
    } finally {
      setCheckingOut(false);
    }
  };

  if (loading) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
          <LoadingSpinner label="Loading your cart..." />
        </div>
      </BaseLayout>
    );
  }

  return (
    <BaseLayout>
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-8 sm:px-6 lg:px-10">
        {/* Page header and clear-cart button */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Your Medicine Cart
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Each cart holds medicines from one pharmacy at a time.
            </p>
          </div>
          {cart && cart.items.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => void handleClear()}>
              Clear Cart
            </Button>
          )}
        </div>

        {errorMessage && <ErrorBanner title="Cart Error" message={errorMessage} />}

        {/* Empty cart state vs active pharmacy items + summary */}
        {!cart || cart.items.length === 0 || !cart.pharmacy ? (
          <div className="space-y-4">
            <EmptyState
              title="Your Cart Is Empty"
              description="Browse nearby pharmacies and add medicines to your cart."
            />
            <div className="text-center">
              <Link href="/">
                <Button>Find Nearby Pharmacies</Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Cart Items */}
            <div className="space-y-4 lg:col-span-8">
              {/* Active pharmacy header card */}
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={cart.pharmacy.logoUrl}
                    alt={cart.pharmacy.name}
                    className="h-11 w-11 rounded-xl border border-slate-200 object-cover"
                  />
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {cart.pharmacy.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {cart.pharmacy.address}
                    </p>
                  </div>
                </div>
                <Link href={`/pharmacies/${cart.pharmacy.id}`}>
                  <Button variant="outline" size="sm">
                    Continue Shopping
                  </Button>
                </Link>
              </div>

              {/* Line items list with quantity stepper/input and remove control */}
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-xs">
                {cart.items.map((item) => {
                  const isBusy = busyMedId === item.medicineId;
                  return (
                    <div
                      key={item.medicineId}
                      className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-4">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-16 w-16 rounded-xl border border-slate-200 object-cover"
                        />
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            {item.name}{" "}
                            <span className="font-medium text-slate-500">
                              ({item.strength})
                            </span>
                          </h3>
                          <p className="text-xs text-slate-500">
                            Unit Price: ৳{item.unitPrice} &bull; Available Stock:{" "}
                            <span className="font-semibold text-emerald-700">
                              {item.remainingStock ??
                                Math.max(0, item.maxStock - item.quantity)}{" "}
                              left
                            </span>{" "}
                            (Max: {item.maxStock})
                          </p>
                          {item.prescriptionRequired && (
                            <span className="mt-1 inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              Prescription Required
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <div className="flex items-center rounded-lg border border-slate-300">
                          <button
                            type="button"
                            disabled={isBusy || item.quantity <= 1}
                            onClick={() =>
                              void handleQuantityChange(
                                item.medicineId,
                                item.quantity - 1
                              )
                            }
                            className="px-3 py-1.5 text-sm font-bold hover:bg-slate-100 disabled:opacity-40"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min={1}
                            max={item.maxStock}
                            disabled={isBusy}
                            value={
                              draftQuantities[item.medicineId] ??
                              String(item.quantity)
                            }
                            onChange={(e) => {
                              setDraftQuantities((prev) => ({
                                ...prev,
                                [item.medicineId]: e.target.value,
                              }));
                            }}
                            onBlur={() => commitDraftQuantity(item)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                commitDraftQuantity(
                                  item,
                                  (e.target as HTMLInputElement).value
                                );
                              }
                            }}
                            className="w-14 border-x border-slate-200 py-1.5 text-center text-sm font-semibold text-slate-900 focus:outline-none disabled:bg-slate-50"
                            aria-label={`Quantity for ${item.name}`}
                          />
                          <button
                            type="button"
                            disabled={isBusy || item.quantity >= item.maxStock}
                            onClick={() =>
                              void handleQuantityChange(
                                item.medicineId,
                                item.quantity + 1
                              )
                            }
                            className="px-3 py-1.5 text-sm font-bold hover:bg-slate-100 disabled:opacity-40"
                          >
                            +
                          </button>
                        </div>

                        <p className="min-w-[72px] text-right text-sm font-bold text-slate-900">
                          ৳{item.lineTotal}
                        </p>

                        <Button
                          variant="danger"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleRemove(item.medicineId)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Summary */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-4 lg:self-start">
              <h2 className="text-lg font-bold text-slate-900">
                Cart Summary
              </h2>

              <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Total Items</dt>
                  <dd className="font-semibold text-slate-900">
                    {cart.totalItems}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Medicine Subtotal</dt>
                  <dd className="text-lg font-extrabold text-emerald-700">
                    ৳{cart.subtotal}
                  </dd>
                </div>
              </dl>

              {cart.requiresPrescription && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  One or more medicines in your cart require a doctor
                  prescription during checkout.
                </div>
              )}

              <div className="mt-6 space-y-3">
                <Button
                  size="lg"
                  isLoading={checkingOut}
                  onClick={() => void handleProceedToCheckout()}
                  className="w-full"
                >
                  Proceed to Checkout
                </Button>
                <Link href={`/pharmacies/${cart.pharmacy.id}`} className="block">
                  <Button variant="outline" size="md" className="w-full">
                    Continue Shopping
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </BaseLayout>
  );
}
