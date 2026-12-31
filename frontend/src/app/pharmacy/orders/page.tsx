"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { Button } from "@/components/ui/Button";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  SkeletonCard,
} from "@/components/ui/Feedback";
import { ApiClientError } from "@/lib/api";
import { logoutUser } from "@/lib/authApi";
import {
  OrderRecord,
  OrderStatus,
  acceptPharmacyOrder,
  cancelPharmacyOrder,
  deliverPharmacyOrder,
  listPharmacyOrders,
} from "@/lib/orderApi";
import { PharmacyProfile, getMyPharmacy } from "@/lib/pharmacyApi";

type FilterTab = "all" | OrderStatus;

const TABS: { key: FilterTab; label: string }[] = [
  { key: "all", label: "All Orders" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
];

/**
 * Next.js page component: pharmacy orders content.
 */
function PharmacyOrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const statusParam = searchParams.get("status");
  const filter: FilterTab =
    statusParam === "pending" ||
    statusParam === "confirmed" ||
    statusParam === "delivered" ||
    statusParam === "cancelled" ||
    statusParam === "all"
      ? statusParam
      : "all";

  const [pharmacy, setPharmacy] = useState<PharmacyProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getMyPharmacy()
      .then((res) => {
        if (!active) return;
        setPharmacy(res.data.pharmacy);
      })
      .catch(() => {
        if (!active) return;
        router.replace("/pharmacy/login");
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  const reloadOrders = useCallback(async (tab: FilterTab) => {
    setListLoading(true);
    setErrorMessage(null);
    try {
      const res = await listPharmacyOrders(tab, 1, 30);
      setOrders(res.data.items);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to load orders."
      );
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!pharmacy) return;
    let active = true;

    listPharmacyOrders(filter, 1, 30)
      .then((res) => {
        if (!active) return;
        setOrders(res.data.items);
        setErrorMessage(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError ? err.message : "Failed to load orders."
        );
      })
      .finally(() => {
        if (active) setListLoading(false);
      });

    return () => {
      active = false;
    };
  }, [pharmacy, filter]);

  const handleAccept = async (order: OrderRecord) => {
    setBusyId(order.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await acceptPharmacyOrder(order.id);
      setSuccessMessage(`Order ${order.orderNumber} confirmed.`);
      await reloadOrders(filter);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to accept order."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCancel = async (order: OrderRecord) => {
    if (
      !window.confirm(
        `Cancel Pending order ${order.orderNumber} and restore stock?`
      )
    ) {
      return;
    }
    setBusyId(order.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await cancelPharmacyOrder(order.id);
      setSuccessMessage(
        `Order ${order.orderNumber} cancelled and stock restored.`
      );
      await reloadOrders(filter);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to cancel order."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDeliver = async (order: OrderRecord) => {
    setBusyId(order.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await deliverPharmacyOrder(order.id);
      setSuccessMessage(
        `Order ${order.orderNumber} marked as Delivered.${
          order.paymentMethod === "cod" ? " COD payment confirmed." : ""
        }`
      );
      await reloadOrders(filter);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to mark order delivered."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    router.replace("/pharmacy/login");
  };

  if (authLoading || !pharmacy) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <LoadingSpinner label="Loading Pharmacy Orders..." />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-transparent text-slate-900">
      <header className="sticky top-0 z-30 border-b border-white/60 bg-white/75 shadow-xs backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-4 py-3.5 sm:px-6 lg:px-10">
          <div className="flex items-center gap-4">
            <Link
              href="/pharmacy/dashboard"
              className="flex items-center gap-2.5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pharmacy.logoUrl}
                alt={pharmacy.name}
                className="h-9 w-9 rounded-xl border border-slate-200 object-cover"
              />
              <span className="text-base font-bold text-slate-900">
                {pharmacy.name}
              </span>
            </Link>

            <nav className="hidden items-center gap-5 text-sm font-medium sm:flex">
              <Link
                href="/pharmacy/dashboard"
                className="text-slate-600 hover:text-emerald-700"
              >
                Overview
              </Link>
              <Link
                href="/pharmacy/orders"
                className="font-semibold text-emerald-700"
              >
                Orders
              </Link>
              <Link
                href="/pharmacy/medicines"
                className="text-slate-600 hover:text-emerald-700"
              >
                Medicines
              </Link>
              <Link
                href="/pharmacy/alerts"
                className="text-slate-600 hover:text-emerald-700"
              >
                Alerts
              </Link>
              <Link
                href="/pharmacy/delivery"
                className="text-slate-600 hover:text-emerald-700"
              >
                Delivery Settings
              </Link>
              <Link
                href="/pharmacy/profile"
                className="text-slate-600 hover:text-emerald-700"
              >
                Profile &amp; Map
              </Link>
              <Link
                href="/pharmacy/reports"
                className="text-slate-600 hover:text-emerald-700"
              >
                Reports
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleLogout()}
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Customer Orders
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Newest orders appear first. Confirmed orders cannot be cancelled.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => router.replace(`/pharmacy/orders?status=${tab.key}`)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  filter === tab.key
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {errorMessage && (
          <ErrorBanner
            title="Order Error"
            message={errorMessage}
            onRetry={() => void reloadOrders(filter)}
          />
        )}
        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
            {successMessage}
          </div>
        )}

        {listLoading ? (
          <div className="space-y-4">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : orders.length === 0 ? (
          <EmptyState
            title="No Orders Found"
            description="There are no orders matching the selected status filter."
          />
        ) : (
          <div className="space-y-5">
            {orders.map((order) => {
              const isBusy = busyId === order.id;
              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-base font-bold text-slate-900">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                            order.status === "delivered"
                              ? "bg-emerald-100 text-emerald-800"
                              : order.status === "confirmed"
                              ? "bg-sky-100 text-sky-800"
                              : order.status === "cancelled"
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {order.status}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {order.paymentMethod === "cod"
                            ? `COD (${order.paymentStatus})`
                            : `SSLCommerz Demo (${order.paymentStatus})`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Placed: {new Date(order.createdAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {order.status === "pending" && (
                        <>
                          <Button
                            size="sm"
                            isLoading={isBusy}
                            onClick={() => void handleAccept(order)}
                          >
                            Accept Order
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void handleCancel(order)}
                          >
                            Cancel Order
                          </Button>
                        </>
                      )}

                      {order.status === "confirmed" && (
                        <Button
                          size="sm"
                          isLoading={isBusy}
                          onClick={() => void handleDeliver(order)}
                        >
                          {order.paymentMethod === "cod"
                            ? "Mark Delivered & Confirm COD"
                            : "Mark Delivered"}
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="space-y-2 lg:col-span-6">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Medicines
                      </p>
                      {order.items.map((item) => (
                        <div
                          key={item.medicineId}
                          className="flex items-center justify-between text-sm"
                        >
                          <span>
                            <strong>{item.name}</strong> ({item.strength})
                            &times; {item.quantity} (৳{item.unitPrice})
                          </span>
                          <span className="font-semibold text-slate-900">
                            ৳{item.lineTotal}
                          </span>
                        </div>
                      ))}

                      {order.prescriptionSnapshot && (
                        <div className="mt-3 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-2.5 text-xs">
                          <a
                            href={order.prescriptionSnapshot.imageUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-emerald-800 underline"
                          >
                            View Prescription
                          </a>
                          <span>
                            ({order.prescriptionSnapshot.statusLabel}
                            {order.prescriptionSnapshot.detectedDoctorName
                              ? ` — ${order.prescriptionSnapshot.detectedDoctorName}`
                              : ""}
                            )
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 lg:col-span-6">
                      <p>
                        <strong>Customer:</strong>{" "}
                        {order.addressSnapshot.fullName} (
                        {order.addressSnapshot.mobile})
                      </p>
                      <p>
                        <strong>Address:</strong>{" "}
                        {order.addressSnapshot.houseRoad},{" "}
                        {order.addressSnapshot.fullAddress},{" "}
                        {order.addressSnapshot.area},{" "}
                        {order.addressSnapshot.district}
                      </p>
                      {order.addressSnapshot.deliveryInstructions && (
                        <p className="italic">
                          Note: {order.addressSnapshot.deliveryInstructions}
                        </p>
                      )}
                      <p className="pt-1">
                        <strong>Subtotal:</strong> ৳{order.subtotal} &bull;{" "}
                        <strong>Delivery ({order.distanceKm} km):</strong> ৳
                        {order.deliveryCharge}
                      </p>
                      <p className="text-sm font-extrabold text-emerald-700">
                        Grand Total: ৳{order.grandTotal}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

/**
 * Next.js page component: pharmacy orders page.
 */
export default function PharmacyOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-transparent">
          <LoadingSpinner label="Loading Pharmacy Orders..." />
        </div>
      }
    >
      <PharmacyOrdersContent />
    </Suspense>
  );
}
