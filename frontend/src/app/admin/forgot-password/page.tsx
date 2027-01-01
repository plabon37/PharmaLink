"use client";

// Super Admin forgot-password page: requests a password-reset email OTP and stores the challenge token
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminAuthLayout } from "@/components/admin/AdminAuthLayout";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { adminForgotPassword } from "@/lib/authApi";

/**
 * Next.js page component: admin forgot password page.
 */
export default function AdminForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validate admin email, request reset OTP, and redirect to /admin/reset-password
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !email.includes("@")) {
      setEmailError("Please enter your registered Super Admin email.");
      return;
    }

    setEmailError(undefined);
    setIsSubmitting(true);

    try {
      const response = await adminForgotPassword(email.trim());
      sessionStorage.setItem(
        "admin_reset_otp_challenge",
        JSON.stringify({
          ...response.data,
          email: email.trim().toLowerCase(),
        })
      );
      router.push("/admin/reset-password");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to send reset OTP. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminAuthLayout
      title="Forgot Password"
      subtitle="Enter your registered Super Admin email to receive a password reset OTP."
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {errorMessage && (
          <ErrorBanner title="Request Failed" message={errorMessage} />
        )}

        <Input
          label="Registered Admin Email"
          type="email"
          autoComplete="email"
          placeholder="admin@pharmalink.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailError}
          required
        />

        <Button
          type="submit"
          size="lg"
          isLoading={isSubmitting}
          className="w-full"
        >
          Send Reset OTP
        </Button>

        <div className="text-center text-sm">
          <Link
            href="/admin/login"
            className="font-medium text-slate-600 hover:text-slate-900"
          >
            &larr; Back to Admin Login
          </Link>
        </div>
      </form>
    </AdminAuthLayout>
  );
}
