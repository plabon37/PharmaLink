"use client";

// Registration page: offers role selection (Customer vs Pharmacy) and handles customer signup
import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, LoadingSpinner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { customerRegister } from "@/lib/customerApi";

/**
 * Next.js page component: customer register content.
 */
function CustomerRegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") || "/account";
  // Skip role chooser if caller explicitly passed a role or post-signup redirect
  const hasRoleOrRedirect = Boolean(
    searchParams.get("role") || searchParams.get("redirect")
  );
  const [selectedCustomer, setSelectedCustomer] = useState(false);

  // Registration form fields and validation errors
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validate registration fields and create customer account
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const errors: Record<string, string> = {};
    if (name.trim().length < 2) {
      errors.name = "Full name must be at least 2 characters.";
    }
    if (!email.trim() || !email.includes("@")) {
      errors.email = "Please enter a valid email address.";
    }
    if (mobile.trim().length < 7) {
      errors.mobile = "Please enter a valid mobile number.";
    }
    if (password.length < 6) {
      errors.password = "Password must be at least 6 characters.";
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      await customerRegister({
        name: name.trim(),
        email: email.trim(),
        mobile: mobile.trim(),
        password,
      });
      router.replace(redirectTo.startsWith("/") ? redirectTo : "/account");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Unable to create account. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Account-type chooser shown before customer form when no role/redirect query param is present
  if (!hasRoleOrRedirect && !selectedCustomer) {
    return (
      <BaseLayout>
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h1 className="text-2xl font-bold text-slate-900">
              Create an Account
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Choose how you would like to join PharmaLink.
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
                  Create a personal account to order medicines and upload prescriptions.
                </span>
                <span className="mt-4 text-xs font-semibold text-emerald-700 group-hover:underline">
                  Register as Customer →
                </span>
              </button>

              <Link
                href="/pharmacy/register"
                className="group flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/60 p-5 text-left transition-all hover:border-sky-500 hover:bg-sky-50/50 hover:shadow-sm"
              >
                <span className="text-base font-bold text-slate-900">
                  Pharmacist / Pharmacy
                </span>
                <span className="mt-1 text-xs leading-relaxed text-slate-600">
                  Apply to register your licensed pharmacy on PharmaLink.
                </span>
                <span className="mt-4 text-xs font-semibold text-sky-700 group-hover:underline">
                  Register Pharmacy →
                </span>
              </Link>
            </div>

            <p className="mt-6 text-center text-xs text-slate-500">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-emerald-700 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </BaseLayout>
    );
  }

  // Customer registration form
  return (
    <BaseLayout>
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-4 py-10 sm:px-6 lg:px-10">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-2xl font-bold text-slate-900">
            Create Customer Account
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Register with your mobile number to save delivery addresses, upload
            prescriptions, and place orders.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {errorMessage && (
              <ErrorBanner title="Registration Failed" message={errorMessage} />
            )}

            <Input
              label="Full Name"
              placeholder="e.g. Ayesha Rahman"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={fieldErrors.name}
              required
            />

            <Input
              label="Email Address"
              type="email"
              placeholder="ayesha@example.com"
              helperText="No email verification required for demo accounts."
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={fieldErrors.email}
              required
            />

            <Input
              label="Mobile Number (Used for Login)"
              type="tel"
              placeholder="017XXXXXXXX"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              error={fieldErrors.mobile}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={fieldErrors.password}
              required
            />

            <Input
              label="Confirm Password"
              type="password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              error={fieldErrors.confirmPassword}
              required
            />

            <Button
              type="submit"
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
            >
              Create Account
            </Button>

            <p className="text-center text-sm text-slate-600">
              Already have an account?{" "}
              <Link
                href={
                  redirectTo !== "/account"
                    ? `/login?redirect=${encodeURIComponent(redirectTo)}`
                    : "/login"
                }
                className="font-semibold text-emerald-700 hover:underline"
              >
                Sign in with Mobile
              </Link>
            </p>
          </form>
        </div>
      </div>
    </BaseLayout>
  );
}

/**
 * Next.js page component: customer register page.
 */
export default function CustomerRegisterPage() {
  return (
    /* Suspense boundary required for useSearchParams in client component */
    <Suspense
      fallback={
        <BaseLayout>
          <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
            <LoadingSpinner label="Loading registration..." />
          </div>
        </BaseLayout>
      }
    >
      <CustomerRegisterContent />
    </Suspense>
  );
}
