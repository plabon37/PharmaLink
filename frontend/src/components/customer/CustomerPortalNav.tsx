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
 * React UI component: customer portal nav. Used in: page.tsx, page.tsx, page.tsx.
 */
export function CustomerPortalNav({
  customerName,
  customerMobile,
}: CustomerPortalNavProps) {
  const pathname = usePathname();

  return (
    <div className="relative z-30 rounded-2xl border border-white/75 bg-white/75 p-5 shadow-sm backdrop-blur-xl sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Customer Dashboard
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-slate-900 sm:text-xl">
            {customerName ? `Welcome back, ${customerName}` : "Your PharmaLink Account"}
          </h2>
          {customerMobile ? (
            <p className="text-xs text-slate-500">Registered Mobile: {customerMobile}</p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <nav className="flex flex-wrap gap-2" aria-label="Customer Dashboard Navigation">
            {CUSTOMER_TABS.map((tab) => {
              const isActive = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>
          <NotificationBell />
        </div>
      </div>
    </div>
  );
}
