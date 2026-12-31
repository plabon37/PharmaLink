"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { SslCommerzGatewayModal } from "@/components/payment/SslCommerzGatewayModal";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, LoadingSpinner } from "@/components/ui/Feedback";
import { ApiClientError } from "@/lib/api";
import { logoutUser } from "@/lib/authApi";
import { PaymentChannel } from "@/lib/orderApi";
import {
  PharmacyOverviewStats,
  PharmacyProfile,
  getMyPharmacyOverview,
  getMySubscriptionPlans,
  renewMyPharmacySubscription,
} from "@/lib/pharmacyApi";
import {
  SubscriptionPlanItem,
  SubscriptionPlanKey,
} from "@/lib/pharmacyApplicationApi";

/**
 * Next.js page component: pharmacy dashboard page.
 */
export default function PharmacyDashboardPage() {
  const router = useRouter();
  const [pharmacy, setPharmacy] = useState<PharmacyProfile | null>(null);
  const [stats, setStats] = useState<PharmacyOverviewStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Subscription renewal state
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>([]);
  const [renewModalOpen, setRenewModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] =
    useState<SubscriptionPlanKey>("1_month");
  const [paymentSession, setPaymentSession] = useState<{
    transactionId: string;
    amount: number;
  } | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [renewSuccess, setRenewSuccess] = useState<string | null>(null);
  const [renewError, setRenewError] = useState<string | null>(null);

  const reloadOverview = async () => {
    const res = await getMyPharmacyOverview();
    setPharmacy(res.data.pharmacy);
    setStats(res.data.stats);
  };

  useEffect(() => {
    let active = true;

    Promise.all([getMyPharmacyOverview(), getMySubscriptionPlans()])
      .then(([ovRes, planRes]) => {
        if (!active) return;
        setPharmacy(ovRes.data.pharmacy);
        setStats(ovRes.data.stats);
        setPlans(planRes.data.plans);
      })
      .catch(() => {
        if (!active) return;
        router.replace("/pharmacy/login");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  const handleOpenGatewayForRenewal = () => {
    const activePlan = plans.find((p) => p.key === selectedPlan);
    if (!activePlan) return;
    setRenewError(null);
    const suffix =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().slice(0, 12).toUpperCase()
        : `${Date.now()}`;
    setRenewModalOpen(false);
    setPaymentSession({
      transactionId: `SUB-REN-${suffix}`,
      amount: activePlan.price,
    });
  };

  const handleConfirmRenewalPayment = async (
    channel: PaymentChannel,
    paymentAccount: string
  ) => {
    if (!paymentSession) return;
    setRenewing(true);
    setRenewError(null);
    try {
      await renewMyPharmacySubscription({
        planKey: selectedPlan,
        paymentChannel: channel,
        paymentAccount,
        transactionId: paymentSession.transactionId,
      });
      setPaymentSession(null);
      await reloadOverview();
      setRenewSuccess(
        "Subscription renewed successfully! Your store is active."
      );
    } catch (err) {
      setPaymentSession(null);
      setRenewError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to renew subscription."
      );
    } finally {
      setRenewing(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutUser();
    } finally {
      router.replace("/pharmacy/login");
      router.refresh();
    }
  };

  if (loading || !pharmacy || !stats) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <LoadingSpinner label="Loading Pharmacy Dashboard..." />
      </div>
    );
  }

  // SRS 4.9.1: Nine overview cards with clean visual hierarchy
  const overviewCards = [
    {
      label: "Total Orders",
      value: stats.totalOrders,
      accent: "border-l-slate-700",
      href: "/pharmacy/orders?status=all",
    },
    {
      label: "Pending Orders",
      value: stats.pendingOrders,
      accent: "border-l-amber-500",
      href: "/pharmacy/orders?status=pending",
    },
    {
      label: "Confirmed Orders",
      value: stats.confirmedOrders,
      accent: "border-l-sky-500",
      href: "/pharmacy/orders?status=confirmed",
    },
    {
      label: "Delivered Orders",
      value: stats.deliveredOrders,
      accent: "border-l-emerald-500",
      href: "/pharmacy/orders?status=delivered",
    },
    {
      label: "Cancelled Orders",
      value: stats.cancelledOrders,
      accent: "border-l-rose-500",
      href: "/pharmacy/orders?status=cancelled",
    },
    {
      label: "Total Types of Medicines",
      value: stats.totalMedicines,
      accent: "border-l-indigo-500",
      href: "/pharmacy/medicines",
    },
    {
      label: "Low Stock Medicines",
      value: stats.lowStockMedicines,
      accent: "border-l-orange-500",
      href: "/pharmacy/alerts",
    },
    {
      label: "Today's Orders",
      value: stats.todaysOrders,
      accent: "border-l-teal-500",
      href: "/pharmacy/orders?status=all",
    },
    {
      label: "Today's Sales",
      value: `৳${stats.todaysSales.toFixed(2)}`,
      accent: "border-l-emerald-600",
      href: "/pharmacy/reports",
    },
  ];

  const quickActions = [
    {
      title: "Live Orders & Fulfillment",
      description:
        "Review incoming orders, verify prescriptions, and update delivery status.",
      href: "/pharmacy/orders",
      badge:
        stats.pendingOrders > 0
          ? `${stats.pendingOrders} Pending`
          : "All Caught Up",
      badgeStyle:
        stats.pendingOrders > 0
          ? "bg-amber-100 text-amber-800"
          : "bg-emerald-100 text-emerald-800",
    },
    {
      title: "Medicine Catalogue",
      description:
        "Add new medicines, adjust prices, stock quantities, and prescription flags.",
      href: "/pharmacy/medicines",
      badge: `${stats.totalMedicines} Items`,
      badgeStyle: "bg-slate-100 text-slate-700",
    },
    {
      title: "Stock & Expiry Alerts",
      description:
        "Monitor low-stock medicines and upcoming batch expiry warnings.",
      href: "/pharmacy/alerts",
      badge:
        stats.lowStockMedicines > 0
          ? `${stats.lowStockMedicines} Low Stock`
          : "Healthy",
      badgeStyle:
        stats.lowStockMedicines > 0
          ? "bg-rose-100 text-rose-800"
          : "bg-emerald-100 text-emerald-800",
    },
    {
      title: "5 km Delivery Slabs",
      description:
        "Configure transparent distance-based delivery charges from 0 to 5 km.",
      href: "/pharmacy/delivery",
      badge: "Distance Pricing",
      badgeStyle: "bg-sky-100 text-sky-800",
    },
    {
      title: "Profile, Map & Schedule",
      description:
        "Update store hours, weekly off-day, manual open/close toggle, and GPS pin.",
      href: "/pharmacy/profile",
      badge: pharmacy.operationalStatus?.label ?? "Open",
      badgeStyle: pharmacy.operationalStatus?.isOpen
        ? "bg-emerald-100 text-emerald-800"
        : "bg-rose-100 text-rose-800",
    },
    {
      title: "Sales & Order Reports",
      description:
        "Inspect daily revenue trends, order completion metrics, and export summaries.",
      href: "/pharmacy/reports",
      badge: `৳${stats.todaysSales.toFixed(0)} Today`,
      badgeStyle: "bg-emerald-100 text-emerald-800",
    },
  ];

  return (
    <div className="flex min-h-screen w-full flex-col bg-transparent text-slate-900">
      <header className="sticky top-0 z-30 border-b border-white/60 bg-white/75 shadow-xs backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-4 py-3.5 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={pharmacy.logoUrl}
              alt={pharmacy.name}
              className="h-10 w-10 rounded-xl border border-slate-200 object-cover"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-slate-900">
                  {pharmacy.name}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    pharmacy.operationalStatus?.isOpen
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-rose-100 text-rose-700"
                  }`}
                >
                  {pharmacy.operationalStatus?.label ??
                    (pharmacy.isManuallyClosed ? "Closed" : "Open")}
                </span>
              </div>
              <span className="block text-xs text-slate-500">
                Pharmacy Partner Console
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-5 text-sm font-medium lg:flex">
            <Link
              href="/pharmacy/dashboard"
              className="font-semibold text-emerald-700"
            >
              Overview
            </Link>
            <Link
              href="/pharmacy/orders"
              className="text-slate-600 hover:text-emerald-700"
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
              Delivery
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

          <div className="flex items-center gap-3">
            <NotificationBell />
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-900">
                {pharmacy.ownerName}
              </p>
              <p className="text-xs text-slate-500">{pharmacy.email}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              isLoading={isLoggingOut}
              onClick={() => void handleLogout()}
            >
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-10">
        {/* Top Store Summary Banner */}
        <section className="rounded-2xl border border-emerald-200/70 bg-gradient-to-r from-emerald-700 via-emerald-800 to-slate-900 p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
                Verified Pharmacy Partner
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                {pharmacy.name}
              </h1>
              <p className="mt-1 text-sm text-emerald-100/90">
                {pharmacy.address} &bull; Licence: {pharmacy.licenceNumber}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link href={`/pharmacies/${pharmacy.id}`}>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                >
                  View Live Storefront
                </Button>
              </Link>
              <Link href="/pharmacy/orders">
                <Button size="sm" className="bg-white text-emerald-900 hover:bg-emerald-50">
                  Manage Orders
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Subscription Status & Renewal Card */}
        {renewSuccess && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
            {renewSuccess}
          </div>
        )}
        {renewError && (
          <ErrorBanner title="Subscription Error" message={renewError} />
        )}

        {pharmacy.subscription && (
          <section
            className={`rounded-2xl border p-5 shadow-xs ${
              pharmacy.isSuspended &&
              pharmacy.suspendedReason === "subscription_expired"
                ? "border-rose-300 bg-rose-50"
                : pharmacy.subscription.isExpiringSoon
                ? "border-amber-300 bg-amber-50"
                : "border-slate-200 bg-white"
            }`}
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    Subscription:{" "}
                    {pharmacy.subscription.planLabel || "Active Plan"}
                  </span>
                  {pharmacy.isSuspended &&
                  pharmacy.suspendedReason === "subscription_expired" ? (
                    <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-bold text-white">
                      EXPIRED &bull; STORE SUSPENDED
                    </span>
                  ) : pharmacy.subscription.isExpiringSoon ? (
                    <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                      Expires in {pharmacy.subscription.daysRemaining} day(s)
                    </span>
                  ) : pharmacy.subscription.daysRemaining !== null ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      {pharmacy.subscription.daysRemaining} days remaining
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {pharmacy.isSuspended &&
                  pharmacy.suspendedReason === "subscription_expired"
                    ? "Your pharmacy subscription has expired and your store is automatically suspended. Renew your subscription now to reactivate."
                    : pharmacy.subscription.endDate
                    ? `Valid until ${new Date(
                        pharmacy.subscription.endDate
                      ).toLocaleDateString()}`
                    : "Manage or upgrade your pharmacy subscription plan."}
                </p>
              </div>

              <Button
                size="sm"
                variant={
                  pharmacy.isSuspended &&
                  pharmacy.suspendedReason === "subscription_expired"
                    ? "danger"
                    : "primary"
                }
                onClick={() => setRenewModalOpen(true)}
              >
                {pharmacy.isSuspended &&
                pharmacy.suspendedReason === "subscription_expired"
                  ? "Renew Subscription Now"
                  : "Renew / Upgrade Plan"}
              </Button>
            </div>
          </section>
        )}

        {/* 9 Overview KPI Cards */}
        <section>
          <h2 className="mb-4 text-lg font-bold text-slate-900">
            Store Performance &amp; Metrics
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
            {overviewCards.map((card) => (
              <Link
                key={card.label}
                href={card.href}
                className={`group block rounded-2xl border border-white/75 border-l-4 ${card.accent} bg-white/75 p-5 shadow-sm backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-white/95 hover:shadow-md`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 group-hover:text-emerald-700">
                    {card.label}
                  </p>
                  <span className="text-xs font-semibold text-slate-400 opacity-0 transition-opacity group-hover:text-emerald-600 group-hover:opacity-100">
                    →
                  </span>
                </div>
                <p className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                  {card.value}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Quick Operations Grid */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              Store Operations &amp; Tools
            </h2>
            <Link
              href="/"
              className="text-xs font-semibold text-emerald-700 hover:underline"
            >
              Browse Marketplace →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="group flex flex-col justify-between rounded-2xl border border-white/75 bg-white/75 p-6 shadow-sm backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-emerald-400/80 hover:bg-white/90 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-700">
                      {action.title}
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${action.badgeStyle}`}
                    >
                      {action.badge}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {action.description}
                  </p>
                </div>
                <span className="mt-4 text-xs font-semibold text-emerald-700 group-hover:underline">
                  Open {action.title.split(" ")[0]} →
                </span>
              </Link>
            ))}
          </div>
        </section>
      </main>

      {/* Renew Subscription Plan Selection Modal */}
      {renewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Renew / Upgrade Pharmacy Subscription
                </h2>
                <p className="text-xs text-slate-500">
                  Select a plan below and pay via SSLCommerz Demo (bKash, Nagad,
                  or Card).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRenewModalOpen(false)}
                className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              {plans.map((plan) => {
                const isSelected = selectedPlan === plan.key;
                return (
                  <button
                    key={plan.key}
                    type="button"
                    onClick={() => setSelectedPlan(plan.key)}
                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-200"
                        : "border-slate-200 bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-slate-900">
                          {plan.label}
                        </span>
                        {isSelected && (
                          <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-2xl font-extrabold text-emerald-700">
                        ৳{plan.price}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {plan.description}
                      </p>
                    </div>
                    <p className="mt-3 text-[11px] font-semibold text-slate-600">
                      +{plan.durationDays} days
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRenewModalOpen(false)}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={handleOpenGatewayForRenewal}>
                {(() => {
                  const p = plans.find((item) => item.key === selectedPlan);
                  return p
                    ? `Proceed to Pay ৳${p.price}`
                    : "Proceed to Pay";
                })()}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* SSLCommerz Demo Gateway for Renewal */}
      {paymentSession && (
        <SslCommerzGatewayModal
          transactionId={paymentSession.transactionId}
          amount={paymentSession.amount}
          pharmacyName={pharmacy.name}
          processing={renewing}
          onConfirm={handleConfirmRenewalPayment}
          onCancel={() => {
            setPaymentSession(null);
            setRenewError("Subscription renewal payment was cancelled.");
          }}
        />
      )}
    </div>
  );
}
