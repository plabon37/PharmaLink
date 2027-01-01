/**
 * Authenticated Pharmacy Owner portal layout shell with store branding,
 * section navigation, real-time notifications, account menu, and footer.
 */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PortalMenu } from "@/components/layout/PortalMenu";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ApiClientError } from "@/lib/api";
import { PharmacyProfile, getMyPharmacy } from "@/lib/pharmacyApi";

// Top-level navigation links for the Pharmacy Owner portal
const PHARMACY_NAV_LINKS = [
  { href: "/pharmacy/dashboard", label: "Dashboard" },
  { href: "/pharmacy/orders", label: "Orders" },
  { href: "/pharmacy/medicines", label: "Medicines" },
  { href: "/pharmacy/alerts", label: "Alerts" },
  { href: "/pharmacy/delivery", label: "Delivery" },
  { href: "/pharmacy/profile", label: "Profile & Map" },
  { href: "/pharmacy/reports", label: "Reports" },
];

interface PharmacyLayoutProps {
  children: React.ReactNode;
}

/**
 * Shared layout for all Pharmacy Owner portal pages (consistent navbar with Bell + Profile + Footer).
 */
export function PharmacyLayout({ children }: PharmacyLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pharmacy, setPharmacy] = useState<PharmacyProfile | null>(null);

  // Load pharmacy profile for header branding and redirect unauthenticated users to login
  useEffect(() => {
    let active = true;
    getMyPharmacy()
      .then((res) => {
        if (active) setPharmacy(res.data.pharmacy);
      })
      .catch((err) => {
        if (
          active &&
          err instanceof ApiClientError &&
          (err.status === 401 || err.status === 403)
        ) {
          router.replace("/pharmacy/login");
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-transparent text-slate-900">
      {/* Sticky Pharmacy Portal Header */}
      <header className="sticky top-0 z-40 w-full border-b border-white/60 bg-white/80 shadow-xs backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-3.5 lg:px-10">
          <div className="flex min-w-0 flex-1 items-center gap-6">
            <Link
              href="/pharmacy/dashboard"
              className="flex min-w-0 items-center gap-2 sm:gap-2.5"
            >
              {pharmacy?.logoUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={pharmacy.logoUrl}
                  alt={pharmacy.name}
                  className="h-8 w-8 shrink-0 rounded-xl border border-slate-200 object-cover sm:h-9 sm:w-9"
                />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-sm font-bold text-white shadow-sm sm:h-9 sm:w-9 sm:text-base">
                  {pharmacy?.name?.charAt(0)?.toUpperCase() || "P"}
                </span>
              )}
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-slate-900 sm:text-base">
                  {pharmacy?.name || "PharmaLink"}
                </span>
                <span className="hidden text-[11px] font-medium text-emerald-700 sm:block">
                  Pharmacy Portal
                </span>
              </div>
            </Link>

            <nav
              aria-label="Pharmacy Navigation"
              className="hidden items-center gap-5 text-sm lg:flex"
            >
              {PHARMACY_NAV_LINKS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`transition-colors ${
                      isActive
                        ? "font-semibold text-emerald-700"
                        : "font-medium text-slate-600 hover:text-emerald-700"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <NotificationBell />
            <PortalMenu />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle pharmacy navigation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d={
                    mobileOpen
                      ? "M6 18L18 6M6 6l12 12"
                      : "M4 6h16M4 12h16M4 18h16"
                  }
                />
              </svg>
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1.5 text-sm">
              {PHARMACY_NAV_LINKS.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-lg px-3 py-2 ${
                      isActive
                        ? "bg-emerald-50 font-semibold text-emerald-700"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 sm:px-6 lg:px-10">
        {children}
      </main>

      <footer className="mt-auto w-full border-t border-slate-800 bg-slate-900 text-slate-300">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-3 px-4 py-6 text-xs sm:flex-row sm:px-6 lg:px-10">
          <p className="text-slate-400">
            &copy; {new Date().getFullYear()} PharmaLink Pharmacy Portal. All
            rights reserved.
          </p>
          <div className="flex items-center gap-5 text-slate-400">
            <Link href="/pharmacy/dashboard" className="hover:text-emerald-400">
              Dashboard
            </Link>
            <Link href="/pharmacy/orders" className="hover:text-emerald-400">
              Orders
            </Link>
            <Link href="/pharmacy/medicines" className="hover:text-emerald-400">
              Medicines
            </Link>
            <Link href="/" className="hover:text-emerald-400">
              Storefront
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
