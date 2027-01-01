"use client";

/**
 * Pharmacy Forgot Password Page
 * Allows pharmacy owners to reset their account password using their registered email.
 */

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { pharmacyForgotPassword } from "@/lib/authApi";

/**
 * Next.js page component: pharmacy forgot password page.
 */
export default function PharmacyForgotPasswordPage() {
  // Form input and submission feedback state
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Validate password rules, submit reset request, and redirect to login on success
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (newPassword.length < 6) {
      setErrorMessage("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      await pharmacyForgotPassword(email.trim(), newPassword);
      setSuccessMessage("Password reset successfully! Redirecting to login...");
      setTimeout(() => {
        router.push("/pharmacy/login");
      }, 1200);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Unable to reset password. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <BaseLayout>
      {/* Centered Password Reset Card */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-md rounded-2xl border border-white/75 bg-white/80 p-7 shadow-lg backdrop-blur-xl sm:p-8">
          <div className="mb-6">
            <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              Pharmacy Partner Portal
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Forgot Password
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Enter your registered pharmacy email and set a new password.
            </p>
          </div>

          {/* Password Reset Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Feedback Banners */}
            {errorMessage && (
              <ErrorBanner title="Reset Failed" message={errorMessage} />
            )}
            {successMessage && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
                {successMessage}
              </div>
            )}

            {/* Email & New Password Fields */}
            <Input
              label="Registered Pharmacy Email"
              type="email"
              placeholder="owner@pharmacy.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="New Password"
              type="password"
              placeholder="At least 6 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />

            <Input
              label="Confirm New Password"
              type="password"
              placeholder="Re-enter new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />

            <Button
              type="submit"
              size="lg"
              isLoading={isSubmitting}
              className="w-full"
            >
              Reset Password
            </Button>

            <p className="text-center text-sm text-slate-600">
              Remember your password?{" "}
              <Link
                href="/pharmacy/login"
                className="font-semibold text-emerald-700 hover:underline"
              >
                Back to Pharmacy Sign In
              </Link>
            </p>
          </form>
        </div>
      </div>
    </BaseLayout>
  );
}
