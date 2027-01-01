/**
 * Split-screen shell layout used across Super Admin authentication pages
 * (login, OTP verification, forgot password, and password reset).
 */
import React from "react";
import Link from "next/link";

/**
 * React UI component: admin auth layout. Used in: page.tsx, page.tsx, page.tsx, page.tsx.
 */
export function AdminAuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-screen w-full grid-cols-1 bg-slate-50 lg:grid-cols-12">
      {/* Left branding panel */}
      <div className="flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 p-8 text-white lg:col-span-5 lg:p-12">
        {/* Brand home link */}
        <div>
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500 text-lg font-bold text-white shadow-sm">
              P
            </span>
            <div>
              <span className="block text-lg font-bold tracking-tight">
                PharmaLink
              </span>
              <span className="block text-xs text-emerald-300">
                Super Admin Portal
              </span>
            </div>
          </Link>
        </div>

        <div className="my-10 space-y-4 lg:my-0">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
            Two-Factor Authentication Enabled
          </span>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Secure Administrative Access
          </h1>
          <p className="max-w-md text-sm leading-relaxed text-slate-300">
            Super Admin access is protected with password verification and
            one-time email OTP verification. All administrative actions are
            recorded in activity logs.
          </p>
        </div>

        <p className="text-xs text-slate-400">
          &copy; 2026 PharmaLink Marketplace &bull; Restricted Admin Access
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex items-center justify-center p-6 sm:p-10 lg:col-span-7 lg:p-16">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {title}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
