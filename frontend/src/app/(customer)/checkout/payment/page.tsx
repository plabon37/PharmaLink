"use client";

// Checkout payment page: reads pending checkout session, launches SSLCommerz demo gateway,
// creates the paid order upon confirmation, and provides receipt viewing/PDF download.
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BaseLayout } from "@/components/layout/BaseLayout";
import {
  PaymentReceiptModal,
  downloadOrderReceiptPdf,
  formatPaymentMethodLabel,
} from "@/components/payment/PaymentReceiptModal";
import { SslCommerzGatewayModal } from "@/components/payment/SslCommerzGatewayModal";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, LoadingSpinner } from "@/components/ui/Feedback";
import { ApiClientError } from "@/lib/api";
import { CheckoutSummary, CheckoutSummaryRequest } from "@/lib/checkoutApi";
import {
  OrderRecord,
  PaymentChannel,
  completeSslCommerzDemo,
  initSslCommerzDemo,
} from "@/lib/orderApi";

interface PendingCheckoutData {
  request: CheckoutSummaryRequest;
  summary: CheckoutSummary;
}

/**
 * Next.js page component: checkout payment page.
 */
export default function CheckoutPaymentPage() {
  const [hydrated, setHydrated] = useState(false);
  const [pending, setPending] = useState<PendingCheckoutData | null>(null);
  const [processing, setProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // SSLCommerz Sandbox Demo Modal
  const [sandboxSession, setSandboxSession] = useState<{
    transactionId: string;
    amount: number;
    pharmacyName: string;
  } | null>(null);

  // Confirmed Order & Receipt Modal
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(
    null
  );
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  // Hydrate pending checkout payload persisted by /checkout in sessionStorage
  useEffect(() => {
    const raw = sessionStorage.getItem("pharmalink_pending_checkout");
    const timer = window.setTimeout(() => {
      if (raw) {
        try {
          setPending(JSON.parse(raw) as PendingCheckoutData);
        } catch {
          setPending(null);
        }
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Initialize an idempotent SSLCommerz demo session and open gateway modal
  const handlePayNow = async () => {
    if (!pending) return;
    setErrorMessage(null);
    setProcessing(true);

    const idempotencyKey =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    try {
      const res = await initSslCommerzDemo({
        ...pending.request,
        idempotencyKey,
      });
      setSandboxSession({
        transactionId: res.data.session.transactionId,
        amount: res.data.session.amount,
        pharmacyName: res.data.session.pharmacyName,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Payment initialization failed."
      );
    } finally {
      setProcessing(false);
    }
  };

  // Finalize order creation once user confirms payment in the gateway modal
  const handleGatewayConfirm = async (
    channel: PaymentChannel,
    paymentAccount: string
  ) => {
    if (!pending || !sandboxSession) return;
    setProcessing(true);
    setErrorMessage(null);
    try {
      const res = await completeSslCommerzDemo({
        ...pending.request,
        transactionId: sandboxSession.transactionId,
        paymentChannel: channel,
        paymentAccount,
      });
      sessionStorage.removeItem("pharmalink_pending_checkout");
      setSandboxSession(null);
      setConfirmedOrder(res.data.order);
    } catch (err) {
      setSandboxSession(null);
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Order creation failed after payment."
      );
    } finally {
      setProcessing(false);
    }
  };

  // Dismiss gateway modal without creating an order
  const handleGatewayCancel = () => {
    setSandboxSession(null);
    setErrorMessage(
      "Payment was cancelled. No order was created. You can try again."
    );
  };

  if (!hydrated) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
          <LoadingSpinner label="Loading payment options..." />
        </div>
      </BaseLayout>
    );
  }

  // Order Confirmation View after payment succeeds
  if (confirmedOrder) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10 sm:px-6 lg:py-14">
          <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-700">
                &#10003;
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                  Payment Successful &amp; Order Confirmed!
                </h1>
                <p className="text-sm text-slate-600">
                  Your order has been placed and marked as{" "}
                  <span className="font-bold text-emerald-700">Paid</span>.
                </p>
              </div>
            </div>

            {/* Confirmed order metadata grid */}
            <div className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Order ID
                </p>
                <p className="font-mono font-bold text-slate-900">
                  {confirmedOrder.orderNumber}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Transaction ID
                </p>
                <p className="break-all font-mono text-xs font-bold text-slate-900">
                  {confirmedOrder.transactionId}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Payment Method
                </p>
                <p className="font-semibold text-slate-900">
                  {formatPaymentMethodLabel(confirmedOrder)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-slate-500">
                  Total Paid
                </p>
                <p className="font-extrabold text-emerald-700">
                  ৳{confirmedOrder.grandTotal} (Paid)
                </p>
              </div>
            </div>

            {/* Receipt and navigation actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                size="md"
                onClick={() => setShowReceiptModal(true)}
              >
                View Payment Receipt
              </Button>
              <Button
                variant="outline"
                size="md"
                onClick={() => downloadOrderReceiptPdf(confirmedOrder)}
              >
                Download Receipt
              </Button>
              <Link href="/orders" className="ml-auto">
                <Button variant="secondary" size="md">
                  Go to My Orders
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {showReceiptModal && (
          <PaymentReceiptModal
            order={confirmedOrder}
            onClose={() => setShowReceiptModal(false)}
          />
        )}
      </BaseLayout>
    );
  }

  // Fallback when user navigates here without an active checkout session
  if (!pending) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-12">
          <ErrorBanner
            title="Checkout Session Not Found"
            message="Please review your cart and delivery address on the checkout page first."
          />
          <Link href="/checkout">
            <Button>Go to Checkout</Button>
          </Link>
        </div>
      </BaseLayout>
    );
  }

  const { summary } = pending;

  return (
    <BaseLayout>
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:py-12">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Online Payment
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Checkout for <strong>{summary.pharmacy.name}</strong>
            </p>
          </div>
          <Link href="/checkout">
            <Button variant="outline" size="sm">
              &larr; Back to Checkout
            </Button>
          </Link>
        </div>

        {errorMessage && (
          <ErrorBanner title="Payment Failed" message={errorMessage} />
        )}

        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Online Payment Method */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:col-span-7">
            <h2 className="text-lg font-bold text-slate-900">
              Payment Method
            </h2>

            <div className="w-full rounded-xl border border-emerald-500 bg-emerald-50/50 p-4 text-left ring-2 ring-emerald-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900">
                  Online Payment (SSLCommerz)
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  bKash &bull; Nagad &bull; Card
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-600">
                Click Confirm below to open the SSLCommerz Gateway and pay
                via bKash, Nagad, or Card.
              </p>
            </div>

            <Button
              size="lg"
              isLoading={processing}
              onClick={() => void handlePayNow()}
              className="mt-2 w-full"
            >
              Confirm &amp; Pay via SSLCommerz (৳{summary.grandTotal})
            </Button>
          </div>

          {/* Summary */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs md:col-span-5">
            <h2 className="text-lg font-bold text-slate-900">Amount Summary</h2>
            <dl className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-600">Items ({summary.items.length})</dt>
                <dd className="font-semibold">৳{summary.subtotal}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">
                  Delivery ({summary.distanceKm} km)
                </dt>
                <dd className="font-semibold">৳{summary.deliveryCharge}</dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-extrabold text-slate-900">
                <dt>Payable Total</dt>
                <dd className="text-emerald-700">৳{summary.grandTotal}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      {/* SSLCommerz Demo Gateway Modal with bKash, Nagad, Card */}
      {sandboxSession && (
        <SslCommerzGatewayModal
          transactionId={sandboxSession.transactionId}
          amount={sandboxSession.amount}
          pharmacyName={sandboxSession.pharmacyName}
          processing={processing}
          onConfirm={handleGatewayConfirm}
          onCancel={handleGatewayCancel}
        />
      )}
    </BaseLayout>
  );
}
