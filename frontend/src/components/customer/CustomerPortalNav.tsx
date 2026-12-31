"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NotificationBell } from "@/components/notifications/NotificationBell";

interface CustomerPortalNavProps {
  customerName?: string;
  customerMobile?: string;
}

const CUSTOMER_TABS = [
  { href: "/account", label: "Profile & Addresses" },
  { href: "/orders", label: "My Orders" },
  { href: "/prescriptions", label: "Prescriptions (AI)" },
  { href: "/cart", label: "My Cart" },
  { href: "/", label: "Browse Pharmacies" },
];

/**
 * React UI component: customer portal nav. Used in: account/page.tsx, orders/page.tsx, prescriptions/page.tsx.
 */
export function CustomerPortalNav({
  customerName,
  customerMobile,
}: CustomerPortalNavProps) {
  const pathname = usePathname();
  const initial = customerName?.trim()?.charAt(0)?.toUpperCase() || "C";

  return (
    <div className="relative z-30 space-y-4">
      {/* Hero Banner */}
      <div className="rounded-2xl border border-emerald-200/40 bg-gradient-to-r from-slate-900 via-emerald-950 to-teal-900 p-6 text-white shadow-md sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-xl font-bold text-emerald-200 shadow-inner">
              {initial}
            </div>
            <div>
              <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
                Customer Dashboard
              </span>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                {customerName
                  ? `Welcome back, ${customerName}`
                  : "Your PharmaLink Account"}
              </h2>
              {customerMobile ? (
                <p className="mt-0.5 text-xs text-slate-300">
                  Registered Mobile: {customerMobile}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-center">
            <div className="rounded-xl border border-white/15 bg-white/10 p-1 backdrop-blur-xs">
              <NotificationBell />
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200/80 bg-white/85 p-2 shadow-xs backdrop-blur-md"
        aria-label="Customer Dashboard Navigation"
      >
        {CUSTOMER_TABS.map((tab) => {
          const isActive = pathname === tab.href;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                isActive
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
