"use client";

// Super Admin login page: validates credentials and triggers the 6-digit email OTP verification step
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminAuthLayout } from "@/components/admin/AdminAuthLayout";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { adminLogin } from "@/lib/authApi";

/**
 * Next.js page component: admin login page.
 */
export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
  }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validate admin credentials, store OTP challenge in sessionStorage, and navigate to /admin/verify-otp
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const errors: { email?: string; password?: string } = {};
    if (!email.trim() || !email.includes("@")) {
      errors.email = "Please enter a valid Super Admin email.";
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
      const response = await adminLogin(email.trim(), password);
      sessionStorage.setItem(
        "admin_login_otp_challenge",
        JSON.stringify({
          ...response.data,
          email: email.trim().toLowerCase(),
        })
      );
      router.push("/admin/verify-otp");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AdminAuthLayout
      title="Super Admin Sign In"
      subtitle="Enter your administrator credentials to receive a 6-digit email OTP."
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {errorMessage && (
          <ErrorBanner title="Sign In Failed" message={errorMessage} />
        )}

        <Input
          label="Admin Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="admin@pharmalink.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          required
        />

        <Input
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          required
        />

        <div className="flex items-center justify-between text-sm">
          <Link
            href="/"
            className="font-medium text-slate-600 hover:text-slate-900"
          >
            &larr; Back to Home
          </Link>
          <Link
            href="/admin/forgot-password"
            className="font-semibold text-emerald-700 hover:text-emerald-800"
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
          Continue with Email OTP
        </Button>
      </form>
    </AdminAuthLayout>
  );
}
