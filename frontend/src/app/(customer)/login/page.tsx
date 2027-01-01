"use client";

// Sign-in page: offers role selection (Customer vs Pharmacy) and handles customer mobile login
// (plus silent redirect to Admin OTP flow if an admin email is entered).
import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, LoadingSpinner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { adminLogin } from "@/lib/authApi";
import { customerLogin } from "@/lib/customerApi";

/**
 * Next.js page component: customer login content.
 */
function CustomerLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/account";
  // Skip role chooser if caller explicitly passed a role or post-login redirect
  const hasRoleOrRedirect = Boolean(
    searchParams.get("role") || searchParams.get("redirect")
  );
  const [selectedCustomer, setSelectedCustomer] = useState(false);

  // Credential and validation state
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    mobile?: string;
    password?: string;
  }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validate inputs and authenticate either as Super Admin (email) or Customer (mobile)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const identifier = mobile.trim();
    const isEmailInput = identifier.includes("@");

    const errors: { mobile?: string; password?: string } = {};
    if (identifier.length < 7) {
      errors.mobile = "Please enter your registered mobile number.";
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
      // Email login routes through Super Admin OTP challenge flow
      if (isEmailInput) {
        try {
          const response = await adminLogin(identifier, password);
          sessionStorage.setItem(
            "admin_login_otp_challenge",
            JSON.stringify({
              ...response.data,
              email: identifier.toLowerCase(),
            })
          );
          router.push("/admin/verify-otp");
          return;
        } catch (adminErr) {
          if (adminErr instanceof ApiClientError && adminErr.status >= 500) {
            setErrorMessage(adminErr.message);
          } else {
            setErrorMessage("Invalid credentials. Please check and try again.");
          }
          return;
        }
      }

      // Standard customer mobile + password login
      await customerLogin(identifier, password);
      router.replace(redirectTo.startsWith("/") ? redirectTo : "/account");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Unable to sign in. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Account-type selector view shown before customer login form when no role/redirect query is present
  if (!hasRoleOrRedirect && !selectedCustomer) {
    return (
      <BaseLayout>
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-2xl font-bold text-slate-900">
              Sign In to PharmaLink
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Select your account type to continue.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setSelectedCustomer(true)}
                className="group flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/60 p-5 text-left transition-all hover:border-emerald-500 hover:bg-emerald-50/50 hover:shadow-sm"
              >
                <span className="text-base font-bold text-slate-900">
                  Customer
                </span>
                <span className="mt-1 text-xs leading-relaxed text-slate-600">
                  Order medicines from nearby verified pharmacies and track deliveries.
                </span>
                <span className="mt-4 text-xs font-semibold text-emerald-700 group-hover:underline">
                  Continue as Customer →
                </span>
              </button>

              <Link
                href="/pharmacy/login"
                className="group flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/60 p-5 text-left transition-all hover:border-sky-500 hover:bg-sky-50/50 hover:shadow-sm"
              >
                <span className="text-base font-bold text-slate-900">
                  Pharmacist / Pharmacy
                </span>
                <span className="mt-1 text-xs leading-relaxed text-slate-600">
                  Manage your pharmacy storefront, inventory, and live orders.
                </span>
                <span className="mt-4 text-xs font-semibold text-sky-700 group-hover:underline">
                  Continue as Pharmacist →
                </span>
              </Link>
            </div>

            <p className="mt-6 text-center text-xs text-slate-500">
              New to PharmaLink?{" "}
              <Link
                href="/register"
                className="font-semibold text-emerald-700 hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </BaseLayout>
    );
  }

  // Customer mobile sign-in form
  return (
    <BaseLayout>
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold text-slate-900">
            Customer Sign In
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Sign in using your registered mobile number and password.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            {errorMessage && (
              <ErrorBanner title="Sign In Failed" message={errorMessage} />
            )}

            <Input
              label="Mobile Number"
              type="text"
              autoComplete="username"
              placeholder="017XXXXXXXX"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              error={fieldErrors.mobile}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              required
            />

            <div className="flex justify-end">
              <Link
                href="/forgot-password"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
            >
              Sign In
            </Button>

            <p className="text-center text-sm text-slate-600">
              New to PharmaLink?{" "}
              <Link
                href={
                  redirectTo !== "/account"
                    ? `/register?redirect=${encodeURIComponent(redirectTo)}`
                    : "/register"
                }
                className="font-semibold text-emerald-700 hover:underline"
              >
                Create an account
              </Link>
            </p>
          </form>
        </div>
      </div>
    </BaseLayout>
  );
}

/**
 * Next.js page component: customer login page.
 */
export default function CustomerLoginPage() {
  return (
    /* Suspense boundary required for useSearchParams in client component */
    <Suspense
      fallback={
        <BaseLayout>
          <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
            <LoadingSpinner label="Loading sign in..." />
          </div>
        </BaseLayout>
      }
    >
      <CustomerLoginContent />
    </Suspense>
  );
}
