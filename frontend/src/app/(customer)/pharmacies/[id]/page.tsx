"use client";

// Public pharmacy store page: shows pharmacy details, delivery slab/radius status, searchable
// medicine catalogue, stock-aware quantity controls, and single-pharmacy cart conflict modal.
import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { Button } from "@/components/ui/Button";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  SkeletonCard,
} from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { addToCart } from "@/lib/cartApi";
import {
  PublicMedicineCard,
  PublicPharmacyStore,
  getPublicPharmacyDetails,
  getPublicPharmacyMedicines,
} from "@/lib/discoveryApi";

/**
 * Next.js page component: pharmacy store content.
 */
function PharmacyStoreContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const pharmacyId = params?.id ?? "";

  // Store metadata and loading/error state
  const [pharmacy, setPharmacy] = useState<PublicPharmacyStore | null>(null);
  const [storeLoading, setStoreLoading] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);

  // Medicine catalogue, debounced search, and cart interaction state
  const [medicines, setMedicines] = useState<PublicMedicineCard[]>([]);
  const [medLoading, setMedLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [addingMedId, setAddingMedId] = useState<string | null>(null);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);
  const [replacePrompt, setReplacePrompt] = useState<{
    medicineId: string;
    quantity: number;
    message: string;
  } | null>(null);

  // Debounce search input before querying pharmacy medicine catalogue
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  // Load pharmacy profile and distance/serviceability using URL coordinates or saved customer location
  useEffect(() => {
    if (!pharmacyId) return;
    let active = true;

    let lat: number | undefined;
    let lng: number | undefined;
    const qLat = searchParams.get("lat");
    const qLng = searchParams.get("lng");

    if (qLat && qLng) {
      lat = Number(qLat);
      lng = Number(qLng);
    } else {
      try {
        const stored = localStorage.getItem("pharmalink_customer_location");
        if (stored) {
          const parsed = JSON.parse(stored) as { lat?: number; lng?: number };
          if (typeof parsed.lat === "number" && typeof parsed.lng === "number") {
            lat = parsed.lat;
            lng = parsed.lng;
          }
        }
      } catch {
        // Ignore storage error
      }
    }

    getPublicPharmacyDetails(pharmacyId, lat, lng)
      .then((res) => {
        if (!active) return;
        setPharmacy(res.data.pharmacy);
        setStoreError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setStoreError(
          err instanceof ApiClientError
            ? err.message
            : "Failed to load pharmacy store."
        );
      })
      .finally(() => {
        if (active) setStoreLoading(false);
      });

    return () => {
      active = false;
    };
  }, [pharmacyId, searchParams]);

  // Fetch active medicines for this pharmacy whenever pharmacyId or debounced search changes
  useEffect(() => {
    if (!pharmacyId) return;
    let active = true;

    getPublicPharmacyMedicines(pharmacyId, debouncedSearch, 1, 500)
      .then((res) => {
        if (!active) return;
        setMedicines(res.data.items);
      })
      .catch(() => {
        if (!active) return;
        setMedicines([]);
      })
      .finally(() => {
        if (active) setMedLoading(false);
      });

    return () => {
      active = false;
    };
  }, [pharmacyId, debouncedSearch]);

  // Quantity selection helpers clamped to available stock
  const getQty = (medId: string) => quantities[medId] ?? 1;

  const updateQty = (medId: string, next: number, maxStock: number) => {
    const clamped = Math.max(1, Math.min(maxStock, next));
    setQuantities((prev) => ({ ...prev, [medId]: clamped }));
  };

  // Add selected quantity to cart; prompt user if cart already holds items from another pharmacy
  const handleAddToCart = async (
    med: PublicMedicineCard,
    replaceCart = false
  ) => {
    const qty = getQty(med.id);
    setAddingMedId(med.id);
    setCartNotice(null);
    setCartError(null);

    try {
      const res = await addToCart({
        medicineId: med.id,
        quantity: qty,
        replaceCart,
      });
      setReplacePrompt(null);
      setMedicines((prev) =>
        prev.map((m) => {
          if (m.id !== med.id) return m;
          const nextStock = Math.max(0, m.stockQty - qty);
          return {
            ...m,
            stockQty: nextStock,
            availabilityStatus: nextStock > 0 ? "Available" : "Out of Stock",
          };
        })
      );
      setQuantities((prev) => ({ ...prev, [med.id]: 1 }));
      setCartNotice(
        `Added ${qty} x ${med.name} to your cart (${res.data.cart.totalItems} item(s) total).`
      );
    } catch (err) {
      if (
        err instanceof ApiClientError &&
        err.status === 409 &&
        err.errors?.code?.[0] === "DIFFERENT_PHARMACY"
      ) {
        setReplacePrompt({
          medicineId: med.id,
          quantity: qty,
          message: err.message,
        });
      } else {
        setCartError(
          err instanceof ApiClientError
            ? err.message
            : "Failed to add item to cart."
        );
      }
    } finally {
      setAddingMedId(null);
    }
  };

  // Replace existing single-pharmacy cart with the new pharmacy's item after user confirmation
  const handleConfirmReplaceCart = async () => {
    if (!replacePrompt) return;
    setAddingMedId(replacePrompt.medicineId);
    setCartError(null);
    try {
      const res = await addToCart({
        medicineId: replacePrompt.medicineId,
        quantity: replacePrompt.quantity,
        replaceCart: true,
      });
      setReplacePrompt(null);
      setMedicines((prev) =>
        prev.map((m) => {
          if (m.id !== replacePrompt.medicineId) return m;
          const nextStock = Math.max(0, m.stockQty - replacePrompt.quantity);
          return {
            ...m,
            stockQty: nextStock,
            availabilityStatus: nextStock > 0 ? "Available" : "Out of Stock",
          };
        })
      );
      setQuantities((prev) => ({ ...prev, [replacePrompt.medicineId]: 1 }));
      setCartNotice(
        `Replaced cart and added item (${res.data.cart.totalItems} item(s) total).`
      );
    } catch (err) {
      setCartError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to replace cart."
      );
    } finally {
      setAddingMedId(null);
    }
  };

  if (storeLoading) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
          <LoadingSpinner label="Loading pharmacy store..." />
        </div>
      </BaseLayout>
    );
  }

  if (storeError || !pharmacy) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-12">
          <ErrorBanner
            title="Store Unavailable"
            message={storeError ?? "Pharmacy not found."}
          />
          <Link href="/">
            <Button variant="outline">&larr; Back to Nearby Pharmacies</Button>
          </Link>
        </div>
      </BaseLayout>
    );
  }

  const isStoreClosed = !pharmacy.operationalStatus.isOpen;

  return (
    <BaseLayout>
      <div className="mx-auto w-full max-w-[1440px] space-y-8 px-4 py-8 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            &larr; Back to Nearby Pharmacies
          </Link>
          <Link href="/cart">
            <Button variant="outline" size="sm">
              View Cart
            </Button>
          </Link>
        </div>

        {/* Store Header Banner */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pharmacy.logoUrl}
                alt={pharmacy.name}
                className="h-20 w-20 rounded-2xl border border-slate-200 object-cover"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
                    {pharmacy.name}
                  </h1>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                      pharmacy.operationalStatus.isOpen
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    {pharmacy.operationalStatus.label}
                  </span>
                </div>

                {pharmacy.description && (
                  <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
                    {pharmacy.description}
                  </p>
                )}

                <div className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                  <span>
                    <strong>Address:</strong> {pharmacy.address}
                  </span>
                  <span>
                    <strong>Phone:</strong> {pharmacy.phone}
                  </span>
                  <span>
                    <strong>Hours:</strong> {pharmacy.openingTime} &ndash;{" "}
                    {pharmacy.closingTime}
                    {pharmacy.weeklyOffDay
                      ? ` (Off: ${pharmacy.weeklyOffDay})`
                      : ""}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs lg:min-w-[260px]">
              <p className="font-semibold uppercase tracking-wider text-slate-500">
                Delivery Information
              </p>
              {pharmacy.distanceKm !== null ? (
                <p className="mt-1.5 text-sm font-bold text-slate-900">
                  {pharmacy.distanceKm} km away &bull;{" "}
                  {pharmacy.withinServiceRadius &&
                  pharmacy.deliveryCharge !== null ? (
                    <span className="text-emerald-700">
                      Delivery ৳{pharmacy.deliveryCharge}
                    </span>
                  ) : (
                    <span className="text-rose-700">
                      Outside {pharmacy.maxDeliveryRadiusKm} km radius
                    </span>
                  )}
                </p>
              ) : (
                <p className="mt-1.5 text-slate-700">
                  Delivers within{" "}
                  <strong>{pharmacy.maxDeliveryRadiusKm} km</strong> (৳
                  {pharmacy.deliverySlabs[0]?.chargeAmount ?? 10} &ndash; ৳
                  {pharmacy.deliverySlabs[pharmacy.deliverySlabs.length - 1]
                    ?.chargeAmount ?? 50}
                  )
                </p>
              )}
            </div>
          </div>

          {isStoreClosed && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">
              <strong>Store Currently Closed:</strong>{" "}
              {pharmacy.operationalStatus.reason}. You can browse this
              pharmacy&apos;s catalogue, but placing new orders is disabled
              until it reopens.
            </div>
          )}
        </section>

        {/* Medicine Search & Catalogue */}
        <section className="space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <h2 className="text-xl font-bold text-slate-900">
              Available Medicines
            </h2>
            <div className="w-full sm:max-w-sm">
              <Input
                placeholder="Search medicine by name or generic..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {cartError && (
            <ErrorBanner title="Cart Error" message={cartError} />
          )}

          {cartNotice && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
              <span>{cartNotice}</span>
              <Link href="/cart">
                <Button size="sm">Go to Cart</Button>
              </Link>
            </div>
          )}

          {medLoading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : medicines.length === 0 ? (
            <EmptyState
              title="No Medicines Found"
              description="No active medicines match your search in this pharmacy."
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {medicines.map((med) => {
                const outOfStock = med.availabilityStatus === "Out of Stock";
                const disabled =
                  isStoreClosed || outOfStock || !pharmacy.withinServiceRadius;

                return (
                  <div
                    key={med.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                  >
                    <div>
                      <div className="relative overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={med.imageUrl}
                          alt={med.name}
                          className="h-44 w-full object-cover"
                        />
                        <span
                          className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            outOfStock
                              ? "bg-rose-100 text-rose-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {outOfStock
                            ? "Out of Stock"
                            : `In Stock (${med.stockQty} left)`}
                        </span>
                      </div>

                      <div className="mt-4 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {med.name}
                          </h3>
                          <span className="shrink-0 text-base font-extrabold text-emerald-700">
                            ৳{med.price}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">
                          {med.genericName} &bull; {med.strength}
                        </p>
                        <p className="text-xs font-medium text-slate-600">
                          Available Stock:{" "}
                          <span
                            className={
                              outOfStock
                                ? "font-bold text-rose-600"
                                : "font-bold text-emerald-700"
                            }
                          >
                            {med.stockQty} unit(s)
                          </span>
                        </p>
                        <div className="pt-1">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              med.prescriptionRequired
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {med.prescriptionRequired
                              ? "Prescription Required"
                              : "No Prescription Required"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4">
                      <div className="flex items-center rounded-lg border border-slate-300">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            updateQty(
                              med.id,
                              getQty(med.id) - 1,
                              med.stockQty
                            )
                          }
                          className="px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={Math.max(1, med.stockQty)}
                          disabled={disabled}
                          value={getQty(med.id)}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "") {
                              setQuantities((prev) => ({
                                ...prev,
                                [med.id]: 1,
                              }));
                              return;
                            }
                            const raw = parseInt(val, 10);
                            if (Number.isNaN(raw) || raw < 1) {
                              updateQty(med.id, 1, Math.max(1, med.stockQty));
                              return;
                            }
                            if (raw > med.stockQty) {
                              setCartError(
                                `Only ${med.stockQty} unit(s) available in stock for "${med.name}". Adjusted to ${med.stockQty}.`
                              );
                              updateQty(med.id, med.stockQty, med.stockQty);
                              return;
                            }
                            setCartError(null);
                            updateQty(med.id, raw, med.stockQty);
                          }}
                          className="w-12 border-x border-slate-200 py-1.5 text-center text-xs font-semibold text-slate-900 focus:outline-none disabled:bg-slate-50"
                          aria-label={`Quantity for ${med.name}`}
                        />
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() =>
                            updateQty(
                              med.id,
                              getQty(med.id) + 1,
                              med.stockQty
                            )
                          }
                          className="px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>

                      <Button
                        size="sm"
                        disabled={disabled}
                        isLoading={addingMedId === med.id}
                        onClick={() => void handleAddToCart(med)}
                        className="flex-1"
                      >
                        {isStoreClosed
                          ? "Store Closed"
                          : outOfStock
                          ? "Out of Stock"
                          : "Add to Cart"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Replace Cart Confirmation Modal */}
      {replacePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              Replace Existing Cart?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {replacePrompt.message}
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setReplacePrompt(null)}
              >
                Keep Current Cart
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={addingMedId === replacePrompt.medicineId}
                onClick={() => void handleConfirmReplaceCart()}
              >
                Replace &amp; Add
              </Button>
            </div>
          </div>
        </div>
      )}
    </BaseLayout>
  );
}

/**
 * Next.js page component: pharmacy store page.
 */
export default function PharmacyStorePage() {
  return (
    /* Suspense boundary required for useSearchParams in client component */
    <Suspense
      fallback={
        <BaseLayout>
          <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
            <LoadingSpinner label="Loading pharmacy store..." />
          </div>
        </BaseLayout>
      }
    >
      <PharmacyStoreContent />
    </Suspense>
  );
}
