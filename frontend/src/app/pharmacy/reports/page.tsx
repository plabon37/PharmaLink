"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingSpinner } from "@/components/ui/Feedback";
import { apiRequest } from "@/lib/api";
import { logoutUser } from "@/lib/authApi";
import { PharmacyProfile, getMyPharmacy } from "@/lib/pharmacyApi";

interface PharmacySalesReport {
  totalSales: number;
  todaysSales: number;
  monthlySales: number;
  totalDeliveredOrders: number;
  cancelledOrders: number;
  deliveryChargeCollection: number;
  medicineWiseSales: {
    name: string;
    strength: string;
    quantitySold: number;
    revenue: number;
  }[];
}

/**
 * Next.js page component: pharmacy reports page.
 */
export default function PharmacyReportsPage() {
  const router = useRouter();
  const [pharmacy, setPharmacy] = useState<PharmacyProfile | null>(null);
  const [report, setReport] = useState<PharmacySalesReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.all([
      getMyPharmacy(),
      apiRequest<{ reports: PharmacySalesReport }>("/pharmacy/me/reports", {
        method: "GET",
      }),
    ])
      .then(([profRes, repRes]) => {
        if (!active) return;
        setPharmacy(profRes.data.pharmacy);
        setReport(repRes.data.reports);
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

  const handleLogout = async () => {
    await logoutUser();
    router.replace("/pharmacy/login");
    router.refresh();
  };

  if (loading || !pharmacy || !report) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <LoadingSpinner label="Loading Sales & Reports..." />
      </div>
    );
  }

  const summaryCards = [
    { label: "Total Sales", value: `৳${report.totalSales.toFixed(2)}` },
    { label: "Today's Sales", value: `৳${report.todaysSales.toFixed(2)}` },
    { label: "Monthly Sales", value: `৳${report.monthlySales.toFixed(2)}` },
    { label: "Delivered Orders", value: report.totalDeliveredOrders },
    { label: "Cancelled Orders", value: report.cancelledOrders },
    {
      label: "Delivery Fee Collection",
      value: `৳${report.deliveryChargeCollection.toFixed(2)}`,
    },
  ];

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
                href="/pharmacy/medicines"
                className="text-slate-600 hover:text-emerald-700"
              >
                Medicines
              </Link>
              <Link
                href="/pharmacy/reports"
                className="font-semibold text-emerald-700"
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

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Sales &amp; Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Cancelled orders are automatically excluded from sales and revenue
            totals.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          {summaryCards.map((c) => (
            <div
              key={c.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {c.label}
              </p>
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {c.value}
              </p>
            </div>
          ))}
        </div>

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            Medicine-Wise Sales
          </h2>
          {report.medicineWiseSales.length === 0 ? (
            <EmptyState
              title="No Sales Recorded Yet"
              description="Active and delivered orders will populate medicine-wise sales here."
            />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="px-5 py-3.5">Medicine</th>
                      <th className="px-5 py-3.5">Strength</th>
                      <th className="px-5 py-3.5">Units Sold</th>
                      <th className="px-5 py-3.5 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.medicineWiseSales.map((row) => (
                      <tr key={`${row.name}-${row.strength}`}>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {row.name}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {row.strength}
                        </td>
                        <td className="px-5 py-3.5 font-medium">
                          {row.quantitySold}
                        </td>
                        <td className="px-5 py-3.5 text-right font-bold text-emerald-700">
                          ৳{row.revenue.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
