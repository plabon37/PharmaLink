"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
} from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { logoutUser } from "@/lib/authApi";
import {
  InventoryAlertsResponse,
  MedicineItem,
  getMyInventoryAlerts,
  updateMyMedicineStock,
} from "@/lib/medicineApi";
import {
  PharmacyProfile,
  getMyPharmacy,
  updateMyInventorySettings,
} from "@/lib/pharmacyApi";

type AlertTab = "low_stock" | "expiring_soon" | "expired";

/**
 * Next.js page component: pharmacy alerts page.
 */
export default function PharmacyAlertsPage() {
  const router = useRouter();
  const [pharmacy, setPharmacy] = useState<PharmacyProfile | null>(null);
  const [alerts, setAlerts] = useState<InventoryAlertsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AlertTab>("low_stock");

  const [lowStockThreshold, setLowStockThreshold] = useState("10");
  const [expiryAlertDays, setExpiryAlertDays] = useState("30");
  const [savingSettings, setSavingSettings] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const refreshAlerts = useCallback(async () => {
    const res = await getMyInventoryAlerts();
    setAlerts(res.data);
    setLowStockThreshold(String(res.data.lowStockThreshold));
    setExpiryAlertDays(String(res.data.expiryAlertDays));
  }, []);

  useEffect(() => {
    let active = true;

    Promise.all([getMyPharmacy(), getMyInventoryAlerts()])
      .then(([profileRes, alertsRes]) => {
        if (!active) return;
        setPharmacy(profileRes.data.pharmacy);
        setAlerts(alertsRes.data);
        setLowStockThreshold(String(alertsRes.data.lowStockThreshold));
        setExpiryAlertDays(String(alertsRes.data.expiryAlertDays));
      })
      .catch(() => {
        if (!active) return;
        router.replace("/pharmacy/login");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const threshold = Number(lowStockThreshold);
    const days = Number(expiryAlertDays);
    if (!Number.isInteger(threshold) || threshold < 0) {
      setErrorMessage("Low-stock threshold must be a whole number >= 0.");
      return;
    }
    if (!Number.isInteger(days) || days < 1) {
      setErrorMessage("Expiry alert window must be at least 1 day.");
      return;
    }

    setSavingSettings(true);
    try {
      await updateMyInventorySettings({
        lowStockThreshold: threshold,
        expiryAlertDays: days,
      });
      await refreshAlerts();
      setSuccessMessage("Inventory alert thresholds updated.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save alert thresholds."
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleQuickRestock = async (med: MedicineItem, addQty: number) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await updateMyMedicineStock(med.id, med.stockQty + addQty);
      await refreshAlerts();
      setSuccessMessage(
        `Added +${addQty} units to "${med.name}" (New stock: ${
          med.stockQty + addQty
        }).`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to update stock."
      );
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    router.replace("/pharmacy/login");
  };

  if (loading || !pharmacy || !alerts) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <LoadingSpinner label="Loading Inventory Alerts..." />
      </div>
    );
  }

  const currentItems =
    activeTab === "low_stock"
      ? alerts.lowStockMedicines
      : activeTab === "expiring_soon"
      ? alerts.expiringSoonMedicines
      : alerts.expiredMedicines;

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
                className="text-slate-600 hover:text-emerald-700"
              >
                Orders
              </Link>
              <Link
                href="/pharmacy/profile"
                className="text-slate-600 hover:text-emerald-700"
              >
                Profile, Map &amp; Schedule
              </Link>
              <Link
                href="/pharmacy/delivery"
                className="text-slate-600 hover:text-emerald-700"
              >
                Delivery Settings
              </Link>
              <Link
                href="/pharmacy/medicines"
                className="text-slate-600 hover:text-emerald-700"
              >
                Medicines
              </Link>
              <Link
                href="/pharmacy/alerts"
                className="font-semibold text-emerald-700"
              >
                Alerts
              </Link>
            </nav>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleLogout()}
          >
            Logout
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Low Stock &amp; Expiry Alerts
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Monitor low-stock medicines, upcoming expiries, and expired items
              automatically hidden from customers.
            </p>
          </div>
          <Link href="/pharmacy/medicines">
            <Button variant="outline" size="sm">
              Manage Medicines &rarr;
            </Button>
          </Link>
        </div>

        {/* Configurable Threshold Settings */}
        <form
          onSubmit={handleSaveSettings}
          className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:grid-cols-3 sm:items-end"
        >
          <Input
            label="Low-Stock Threshold (Units)"
            type="number"
            min={0}
            value={lowStockThreshold}
            onChange={(e) => setLowStockThreshold(e.target.value)}
            required
          />
          <Input
            label="Upcoming Expiry Alert Window (Days)"
            type="number"
            min={1}
            max={365}
            value={expiryAlertDays}
            onChange={(e) => setExpiryAlertDays(e.target.value)}
            required
          />
          <Button type="submit" isLoading={savingSettings}>
            Save Alert Thresholds
          </Button>
        </form>

        {errorMessage && (
          <ErrorBanner title="Error" message={errorMessage} />
        )}
        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
            {successMessage}
          </div>
        )}

        {/* Alert Tabs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setActiveTab("low_stock")}
            className={`rounded-2xl border p-5 text-left transition-colors ${
              activeTab === "low_stock"
                ? "border-amber-400 bg-amber-50"
                : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Low Stock (&le; {alerts.lowStockThreshold} units)
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {alerts.counts.lowStockCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("expiring_soon")}
            className={`rounded-2xl border p-5 text-left transition-colors ${
              activeTab === "expiring_soon"
                ? "border-orange-400 bg-orange-50"
                : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-orange-800">
              Expiring Within {alerts.expiryAlertDays} Days
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {alerts.counts.expiringSoonCount}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("expired")}
            className={`rounded-2xl border p-5 text-left transition-colors ${
              activeTab === "expired"
                ? "border-rose-400 bg-rose-50"
                : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-800">
              Expired (Hidden from Sale)
            </p>
            <p className="mt-2 text-3xl font-bold text-slate-900">
              {alerts.counts.expiredCount}
            </p>
          </button>
        </div>

        {/* Alert Items Table */}
        {currentItems.length === 0 ? (
          <EmptyState
            title="No Medicines in This Category"
            description="Everything looks healthy for this alert category."
          />
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-5 py-3.5">Medicine</th>
                    <th className="px-5 py-3.5">Stock</th>
                    <th className="px-5 py-3.5">Expiry Date</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Quick Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentItems.map((med) => (
                    <tr key={med.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={med.imageUrl}
                            alt={med.name}
                            className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                          />
                          <div>
                            <p className="font-bold text-slate-900">
                              {med.name} ({med.strength})
                            </p>
                            <p className="text-xs text-slate-500">
                              {med.genericName}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-800">
                        {med.stockQty}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {new Date(med.expiryDate).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            med.isExpired
                              ? "bg-rose-100 text-rose-800"
                              : med.isLowStock
                              ? "bg-amber-100 text-amber-800"
                              : "bg-orange-100 text-orange-800"
                          }`}
                        >
                          {med.isExpired
                            ? "Expired (Unavailable)"
                            : med.availabilityStatus}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {activeTab === "low_stock" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleQuickRestock(med, 20)}
                          >
                            +20 Restock
                          </Button>
                        ) : (
                          <Link href="/pharmacy/medicines">
                            <Button size="sm" variant="outline">
                              Update in Catalogue
                            </Button>
                          </Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
