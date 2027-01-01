"use client";

/**
 * Pharmacy Sales & Reports Page
 * Displays revenue KPIs (excluding cancelled orders) and a medicine-wise sales breakdown.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PharmacyLayout } from "@/components/pharmacy/PharmacyLayout";
import { Button } from "@/components/ui/Button";
import { EmptyState, LoadingSpinner } from "@/components/ui/Feedback";
import { apiRequest } from "@/lib/api";
import { logoutUser } from "@/lib/authApi";
import { PharmacyProfile, getMyPharmacy } from "@/lib/pharmacyApi";

// Shape of the pharmacy sales & analytics report returned by /pharmacy/me/reports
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

  // Fetch authenticated pharmacy profile and sales report in parallel on mount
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

  // Sign out and return to pharmacy login
  const handleLogout = async () => {
    await logoutUser();
    router.replace("/pharmacy/login");
    router.refresh();
  };

  // Loading gate while profile and report data are fetched
  if (loading || !pharmacy || !report) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <LoadingSpinner label="Loading Sales & Reports..." />
      </div>
    );
  }

  // Top-level KPI summary cards displayed in the 6-column grid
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
    <PharmacyLayout>
      <div className="space-y-8">
        {/* Page Header */}
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Sales &amp; Reports
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Cancelled orders are automatically excluded from sales and revenue
            totals.
          </p>
        </div>

        {/* Summary KPI Cards */}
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

        {/* Medicine-Wise Sales Breakdown Table */}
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
      </div>
    </PharmacyLayout>
  );
}
