"use client";

/**
 * Pharmacy Login Page
 * Authenticates pharmacy owners (with fallback OTP redirect for Super Admin accounts)
 * and links to password reset, application status, and pharmacy registration.
 */

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { adminLogin } from "@/lib/authApi";
import { pharmacyLogin } from "@/lib/pharmacyApi";

/**
 * Next.js page component: pharmacy login page.
 */
export default function PharmacyLoginPage() {
  // Credentials, per-field validation, and submission state
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validate credentials, attempt pharmacy login, and fall back to admin OTP flow if applicable
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const errors: { email?: string; password?: string } = {};
    if (!email.trim() || !email.includes("@")) {
      errors.email = "Please enter your registered pharmacy email.";
    }
    if (password.length < 6) {
      errors.password = "Password must be at least 6 characters.";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      await pharmacyLogin(email.trim(), password);
      router.replace("/pharmacy/dashboard");
    } catch (err) {
      if (err instanceof ApiClientError) {
        // If pharmacy login fails, check whether the credentials belong to a Super Admin
        try {
          const response = await adminLogin(email.trim(), password);
          sessionStorage.setItem(
            "admin_login_otp_challenge",
            JSON.stringify({
              ...response.data,
              email: email.trim().toLowerCase(),
            })
          );
          router.push("/admin/verify-otp");
          return;
        } catch {
          setErrorMessage(err.message);
        }
      } else {
        setErrorMessage("Unable to sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BaseLayout>
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
        <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:grid-cols-12">
          {/* Left Branding & Eligibility Column */}
          <div className="flex flex-col justify-between bg-gradient-to-br from-emerald-700 via-emerald-800 to-slate-900 p-8 text-white lg:col-span-5 lg:p-10">
            <div>
              <span className="inline-flex rounded-full border border-emerald-400/30 bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-100">
                Pharmacy Partner Portal
              </span>
              <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">
                Sign In to Your Pharmacy Dashboard
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-emerald-100/90">
                Manage medicines, stock alerts, 5 km delivery charges, store
                schedule, and live customer orders in one place.
              </p>
            </div>

            <div className="mt-8 space-y-2 border-t border-white/15 pt-5 text-xs text-emerald-100/80">
              <p>
                Only Super Admin-approved and active pharmacies can sign in.
              </p>
              <p>
                New pharmacy?{" "}
                <Link
                  href="/pharmacy/register"
                  className="font-semibold text-white underline"
                >
                  Apply here
                </Link>
              </p>
            </div>
          </div>

          {/* Right Login Form Column */}
          <div className="p-6 sm:p-10 lg:col-span-7">
            <h2 className="text-xl font-bold text-slate-900">
              Pharmacy Owner Login
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Enter your registered email and password.
            </p>

            <form
              onSubmit={handleSubmit}
              className="mt-6 space-y-5"
              noValidate
            >
              {errorMessage && (
                <ErrorBanner title="Login Denied" message={errorMessage} />
              )}

              {/* Credential Inputs */}
              <Input
                label="Pharmacy Email"
                type="email"
                autoComplete="email"
                placeholder="owner@pharmacy.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldErrors.email}
                required
              />

              <Input
                label="Password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={fieldErrors.password}
                required
              />

              {/* Recovery, Application Status & Registration Links */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <Link
                  href="/pharmacy/forgot-password"
                  className="font-semibold text-emerald-700 hover:underline"
                >
                  Forgot password?
                </Link>
                <Link
                  href="/pharmacy/status"
                  className="font-medium text-slate-600 hover:text-slate-900"
                >
                  Check application status
                </Link>
                <Link
                  href="/pharmacy/register"
                  className="font-medium text-slate-600 hover:text-slate-900"
                >
                  Register new pharmacy
                </Link>
              </div>

              <Button
                type="submit"
                size="lg"
                isLoading={isSubmitting}
                className="w-full"
              >
                Sign In to Dashboard
              </Button>
            </form>
          </div>
        </div>
      </div>
    </BaseLayout>
  );
}
