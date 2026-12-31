"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, LoadingSpinner } from "@/components/ui/Feedback";
import { ApiClientError } from "@/lib/api";
import { logoutUser } from "@/lib/authApi";
import {
  DeliverySlabItem,
  PharmacyProfile,
  getMyDeliverySlabs,
  getMyPharmacy,
  updateMyDeliverySlabs,
} from "@/lib/pharmacyApi";

const SLAB_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "0 – 1 km (inclusive)",
  2: "> 1 – 2 km (inclusive)",
  3: "> 2 – 3 km (inclusive)",
  4: "> 3 – 4 km (inclusive)",
  5: "> 4 – 5 km (inclusive)",
};

/**
 * Next.js page component: pharmacy delivery page.
 */
export default function PharmacyDeliveryPage() {
  const router = useRouter();
  const [pharmacy, setPharmacy] = useState<PharmacyProfile | null>(null);
  const [slabs, setSlabs] = useState<DeliverySlabItem[]>([]);
  const [hasMapLocation, setHasMapLocation] = useState(false);
  const [maxRadiusKm, setMaxRadiusKm] = useState(5);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    Promise.all([getMyPharmacy(), getMyDeliverySlabs()])
      .then(([profileRes, slabRes]) => {
        if (!active) return;
        setPharmacy(profileRes.data.pharmacy);
        setSlabs(slabRes.data.slabs);
        setHasMapLocation(slabRes.data.hasMapLocation);
        setMaxRadiusKm(slabRes.data.maxDeliveryRadiusKm);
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

  const handleChargeChange = (
    upperDistanceKm: 1 | 2 | 3 | 4 | 5,
    rawValue: string
  ) => {
    const parsed = rawValue === "" ? 0 : Number(rawValue);
    if (Number.isNaN(parsed) || parsed < 0) return;
    setSlabs((prev) =>
      prev.map((s) =>
        s.upperDistanceKm === upperDistanceKm
          ? { ...s, chargeAmount: parsed }
          : s
      )
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSaving(true);

    try {
      const res = await updateMyDeliverySlabs(slabs);
      setSlabs(res.data.slabs);
      setSuccessMessage("Delivery slab charges saved successfully.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save delivery slabs."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    router.replace("/pharmacy/login");
  };

  if (loading || !pharmacy) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <LoadingSpinner label="Loading Delivery Settings..." />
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
                className="font-semibold text-emerald-700"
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
                className="text-slate-600 hover:text-emerald-700"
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
              Delivery Distance &amp; Charge Slabs
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Configure delivery fees for each distance band up to the fixed{" "}
              {maxRadiusKm} km service radius.
            </p>
          </div>

          <Link href="/pharmacy/dashboard">
            <Button variant="outline" size="sm">
              &larr; Back to Overview
            </Button>
          </Link>
        </div>

        {/* Service Availability & Radius Notice */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Maximum Service Limit
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              Fixed {maxRadiusKm} km Radius
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Customers beyond {maxRadiusKm} km from your store pin cannot
              place orders from your pharmacy.
            </p>
          </div>

          <div
            className={`rounded-2xl border p-5 ${
              hasMapLocation
                ? "border-slate-200 bg-white"
                : "border-amber-200 bg-amber-50"
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Map Coordinates Status
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {hasMapLocation
                ? "Ready for 5 km Discovery"
                : "Map Pin Not Set Yet"}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {hasMapLocation ? (
                "Your store coordinates are saved and ready for distance-based delivery calculation."
              ) : (
                <>
                  Please set your pharmacy pin in{" "}
                  <Link
                    href="/pharmacy/profile"
                    className="font-semibold text-emerald-700 underline"
                  >
                    Profile, Map &amp; Schedule
                  </Link>{" "}
                  so customers can discover your store.
                </>
              )}
            </p>
          </div>
        </div>

        {errorMessage && (
          <ErrorBanner title="Save Failed" message={errorMessage} />
        )}
        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
            {successMessage}
          </div>
        )}

        <form
          onSubmit={handleSave}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-6 py-4">Distance Band</th>
                  <th className="px-6 py-4">Slab</th>
                  <th className="px-6 py-4">Delivery Charge (৳ BDT)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {slabs.map((slab) => (
                  <tr key={slab.upperDistanceKm} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {SLAB_LABELS[slab.upperDistanceKm]}
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      Slab {slab.upperDistanceKm}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex max-w-[180px] items-center gap-2">
                        <span className="text-sm font-semibold text-slate-500">
                          ৳
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          step={1}
                          value={slab.chargeAmount}
                          onChange={(e) =>
                            handleChargeChange(
                              slab.upperDistanceKm,
                              e.target.value
                            )
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                          required
                        />
                      </div>
                    </td>
                  </tr>
                ))}

                <tr className="bg-rose-50/40 text-slate-500">
                  <td className="px-6 py-4 font-medium text-rose-800">
                    &gt; 5 km
                  </td>
                  <td className="px-6 py-4 text-xs text-rose-700">
                    Outside Radius
                  </td>
                  <td className="px-6 py-4 text-xs font-semibold text-rose-700">
                    Not Serviceable (Order Blocked)
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-end border-t border-slate-200 bg-slate-50 px-6 py-4">
            <Button type="submit" size="lg" isLoading={saving}>
              Save Delivery Charges
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
