"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { CustomerPortalNav } from "@/components/customer/CustomerPortalNav";
import {
  PaymentReceiptModal,
  formatPaymentMethodLabel,
  formatPaymentStatusLabel,
} from "@/components/payment/PaymentReceiptModal";
import { Button } from "@/components/ui/Button";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
} from "@/components/ui/Feedback";
import { ApiClientError } from "@/lib/api";
import { getCustomerProfile } from "@/lib/customerApi";
import { OrderRecord, cancelMyOrder, listMyOrders } from "@/lib/orderApi";

/**
 * Next.js page component: customer orders content.
 */
function CustomerOrdersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const justPlaced = searchParams.get("placed") === "1";
  const targetOrderId = searchParams.get("orderId");

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<OrderRecord | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(
    justPlaced ? "Order placed successfully! Waiting for pharmacy confirmation." : null
  );

  const reloadOrders = useCallback(async () => {
    const res = await listMyOrders();
    setOrders(res.data.orders);
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([getCustomerProfile(), listMyOrders()])
      .then(([, ordRes]) => {
        if (!active) return;
        setOrders(ordRes.data.orders);
      })
      .catch(() => {
        if (!active) return;
        router.replace("/login?redirect=/orders");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  const handleCancelOrder = async (order: OrderRecord) => {
    if (
      !window.confirm(
        `Cancel order ${order.orderNumber}? Only Pending orders can be cancelled.`
      )
    ) {
      return;
    }

    setBusyId(order.id);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await cancelMyOrder(order.id);
      setSuccessMessage(`Order ${order.orderNumber} cancelled.`);
      await reloadOrders();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to cancel order."
      );
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
          <LoadingSpinner label="Loading your orders..." />
        </div>
      </BaseLayout>
    );
  }

  return (
    <BaseLayout>
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-8 sm:px-6 lg:px-10">
        <CustomerPortalNav />

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              My Orders &amp; Tracking
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Newest orders appear first. Only Pending orders can be cancelled.
            </p>
          </div>
          <Link href="/">
            <Button size="sm">Order More Medicines</Button>
          </Link>
        </div>

        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
            {successMessage}
          </div>
        )}
        {errorMessage && (
          <ErrorBanner title="Order Error" message={errorMessage} />
        )}

        {orders.length === 0 ? (
          <EmptyState
            title="No Orders Placed Yet"
            description="Browse nearby pharmacies and place your first medicine order."
          />
        ) : (
          <div className="space-y-5">
            {orders.map((order) => (
              <div
                key={order.id}
                id={`order-card-${order.id}`}
                className={`rounded-2xl border bg-white p-6 shadow-xs ${
                  targetOrderId === order.id
                    ? "border-emerald-500 ring-2 ring-emerald-400"
                    : "border-slate-200"
                }`}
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
                        {formatPaymentMethodLabel(order)} (
                        {formatPaymentStatusLabel(order.paymentStatus)})
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Pharmacy:{" "}
                      <strong>{order.pharmacyName ?? order.pharmacyId}</strong>{" "}
                      &bull; Placed:{" "}
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {(order.paymentStatus === "paid" ||
                      order.paymentStatus === "paid_demo" ||
                      order.paymentStatus === "collected") && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setReceiptOrder(order)}
                      >
                        Payment Receipt
                      </Button>
                    )}

                    {order.status === "pending" && (
                      <Button
                        variant="danger"
                        size="sm"
                        isLoading={busyId === order.id}
                        onClick={() => void handleCancelOrder(order)}
                      >
                        Cancel Order
                      </Button>
                    )}
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="space-y-2 lg:col-span-7">
                    {order.items.map((item) => (
                      <div
                        key={item.medicineId}
                        className="flex items-center justify-between text-sm"
                      >
                        <span>
                          <strong>{item.name}</strong> ({item.strength}) &times;{" "}
                          {item.quantity}
                        </span>
                        <span className="font-semibold text-slate-900">
                          ৳{item.lineTotal}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1.5 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 lg:col-span-5">
                    <p>
                      <strong>Delivery Address:</strong>{" "}
                      {order.addressSnapshot.houseRoad},{" "}
                      {order.addressSnapshot.fullAddress},{" "}
                      {order.addressSnapshot.area}
                    </p>
                    <p>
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
            ))}
          </div>
        )}
      </div>

      {receiptOrder && (
        <PaymentReceiptModal
          order={receiptOrder}
          onClose={() => setReceiptOrder(null)}
        />
      )}
    </BaseLayout>
  );
}

/**
 * Next.js page component: customer orders page.
 */
export default function CustomerOrdersPage() {
  return (
    <Suspense
      fallback={
        <BaseLayout>
          <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
            <LoadingSpinner label="Loading your orders..." />
          </div>
        </BaseLayout>
      }
    >
      <CustomerOrdersContent />
    </Suspense>
  );
}
