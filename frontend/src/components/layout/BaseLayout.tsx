/**
 * Public storefront shell layout providing the sticky header (branding,
 * primary nav, notifications, cart badge, portal menu, mobile drawer)
 * and dynamic CMS-driven footer.
 */
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CartNavLink } from "@/components/layout/CartNavLink";
import { PortalMenu } from "@/components/layout/PortalMenu";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import {
  PublicWebsiteContent,
  getPublicWebsiteContent,
} from "@/lib/discoveryApi";

// Fallback branding/contact metadata shown before public CMS content loads
const DEFAULT_PUBLIC_CONTENT: PublicWebsiteContent = {
  siteName: "PharmaLink",
  siteTagline: "Trusted Pharmacy Marketplace",
  logoUrl: "",
  heroBadge: "5 km Verified Local Pharmacy Network",
  heroTitle: "Trusted Local Pharmacies, Delivered Within 5 km.",
  heroSubtitle: "",
  heroImageUrl: "",
  heroImages: [],
  heroSlideIntervalMs: 4000,
  aboutTitle: "About PharmaLink",
  aboutDescription: "",
  contactEmail: "support@pharmalink.local",
  contactPhone: "+880 1700-000000",
  contactAddress: "Dhaka, Bangladesh",
  footerText:
    "Multi-pharmacy medicine ordering marketplace connecting customers with approved local pharmacies within 5 km.",
};

/**
 * React UI component: base layout. Used in: page.tsx, page.tsx, page.tsx, page.tsx.
 */
export function BaseLayout({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [content, setContent] = useState<PublicWebsiteContent>(
    DEFAULT_PUBLIC_CONTENT
  );

  // Hydrate header/footer branding from published CMS content
  useEffect(() => {
    let active = true;
    getPublicWebsiteContent()
      .then((res) => {
        if (active && res.data.content) {
          setContent(res.data.content);
        }
      })
      .catch(() => {
        // Fallback to default branding
      });
    return () => {
      active = false;
    };
  }, []);

  const brandInitial = content.siteName.trim().charAt(0).toUpperCase() || "P";

  return (
    <div className="flex min-h-screen w-full flex-col bg-transparent text-slate-900">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-white/60 bg-white/75 shadow-xs backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-3.5 lg:px-10">
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-3">
            {content.logoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={content.logoUrl}
                alt={content.siteName}
                className="h-10 w-10 rounded-xl border border-slate-200 bg-white object-contain p-0.5 shadow-xs"
              />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-lg font-bold text-white shadow-sm">
                {brandInitial}
              </span>
            )}
            <div>
              <span className="block text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                {content.siteName}
              </span>
              <span className="hidden text-xs font-medium text-emerald-700 sm:block">
                {content.siteTagline || "Trusted Pharmacy Marketplace"}
              </span>
            </div>
          </Link>

          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
          >
            <Link href="/" className="transition-colors hover:text-emerald-700">
              Home
            </Link>
            <Link
              href="/#location"
              className="transition-colors hover:text-emerald-700"
            >
              Nearby Pharmacies
            </Link>
            <Link
              href="/#how-it-works"
              className="transition-colors hover:text-emerald-700"
            >
              How It Works
            </Link>
            <Link
              href="/#about-us"
              className="transition-colors hover:text-emerald-700"
            >
              About Us
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <NotificationBell />
            <CartNavLink />
            <PortalMenu />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 md:hidden"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                {mobileMenuOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <nav className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                Home
              </Link>
              <Link
                href="/#location"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                Nearby Pharmacies
              </Link>
              <Link
                href="/#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                How It Works
              </Link>

              <div className="mt-2 border-t border-slate-100 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-emerald-600 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Register
                  </Link>
                </div>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex w-full flex-1 flex-col">{children}</main>

      {/* Public Storefront Footer */}
      <footer className="w-full border-t border-emerald-900/30 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-slate-300">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                {content.logoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={content.logoUrl}
                    alt={content.siteName}
                    className="h-9 w-9 rounded-xl border border-white/15 bg-white object-contain p-1"
                  />
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-sm font-bold text-white">
                    {brandInitial}
                  </span>
                )}
                <span className="text-base font-bold text-white">
                  {content.siteName}
                </span>
              </div>
              <p className="mt-2.5 max-w-xs text-xs leading-relaxed text-slate-400">
                {content.footerText}
              </p>
            </div>

            <div className="text-xs">
              <p className="font-semibold uppercase tracking-wider text-white">
                Explore
              </p>
              <ul className="mt-2.5 space-y-1.5 text-slate-400">
                <li>
                  <Link href="/#location" className="transition-colors hover:text-emerald-300">
                    Nearby Pharmacies
                  </Link>
                </li>
                <li>
                  <Link href="/#how-it-works" className="transition-colors hover:text-emerald-300">
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link href="/#about-us" className="transition-colors hover:text-emerald-300">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link href="/#contact" className="transition-colors hover:text-emerald-300">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            <div className="text-xs">
              <p className="font-semibold uppercase tracking-wider text-white">
                Account
              </p>
              <ul className="mt-2.5 space-y-1.5 text-slate-400">
                <li>
                  <Link href="/login" className="transition-colors hover:text-emerald-300">
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="transition-colors hover:text-emerald-300">
                    Register
                  </Link>
                </li>
                <li>
                  <Link href="/orders" className="transition-colors hover:text-emerald-300">
                    My Orders
                  </Link>
                </li>
                <li>
                  <Link href="/cart" className="transition-colors hover:text-emerald-300">
                    View Cart
                  </Link>
                </li>
              </ul>
            </div>

            <div className="text-xs text-slate-400 lg:text-right">
              <p className="font-semibold text-white">
                &copy; 2026 {content.siteName}
              </p>
              <p className="mt-1 text-slate-300">{content.contactPhone}</p>
              <p className="mt-0.5 text-emerald-400">{content.contactEmail}</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
