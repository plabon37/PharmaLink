"use client";

// Super Admin password reset page: verifies 6-digit OTP from sessionStorage challenge and sets a new password
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminAuthLayout } from "@/components/admin/AdminAuthLayout";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import {
  OtpChallengeResponse,
  adminResetPassword,
  resendAdminOtp,
} from "@/lib/authApi";

interface StoredChallenge extends OtpChallengeResponse {
  email: string;
}

/**
 * Next.js page component: admin reset password page.
 */
export default function AdminResetPasswordPage() {
  const router = useRouter();

  // Challenge hydration and form state
  const [challenge, setChallenge] = useState<StoredChallenge | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    otp?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Load OTP reset challenge and initial resend cooldown from sessionStorage
  useEffect(() => {
    const raw = sessionStorage.getItem("admin_reset_otp_challenge");
    const timer = window.setTimeout(() => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as StoredChallenge;
          setChallenge(parsed);
          const remaining = Math.max(
            0,
            Math.ceil(
              (new Date(parsed.resendAvailableAt).getTime() - Date.now()) / 1000
            )
          );
          setCooldownSeconds(remaining);
        } catch {
          setChallenge(null);
        }
      }
      setHydrated(true);
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  // Tick down OTP resend cooldown timer every second
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [cooldownSeconds]);

  // Validate OTP + new password fields and complete password reset
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setErrorMessage(null);
    setInfoMessage(null);

    const errors: {
      otp?: string;
      newPassword?: string;
      confirmPassword?: string;
    } = {};

    if (!/^\d{6}$/.test(otp.trim())) {
      errors.otp = "Please enter the 6-digit OTP code.";
    }
    if (newPassword.length < 8) {
      errors.newPassword = "New password must be at least 8 characters.";
    }
    if (newPassword !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      await adminResetPassword(
        challenge.challengeToken,
        otp.trim(),
        newPassword
      );
      sessionStorage.removeItem("admin_reset_otp_challenge");
      setInfoMessage("Password reset successful! Redirecting to login...");
      window.setTimeout(() => {
        router.replace("/admin/login");
      }, 1200);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to reset password. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Request a fresh reset OTP once cooldown expires
  const handleResend = async () => {
    if (!challenge || cooldownSeconds > 0) return;
    setErrorMessage(null);
    setInfoMessage(null);
    setIsResending(true);

    try {
      const response = await resendAdminOtp(challenge.challengeToken);
      const updated: StoredChallenge = {
        ...response.data,
        email: challenge.email,
      };
      setChallenge(updated);
      sessionStorage.setItem(
        "admin_reset_otp_challenge",
        JSON.stringify(updated)
      );
      const remaining = Math.max(
        0,
        Math.ceil(
          (new Date(updated.resendAvailableAt).getTime() - Date.now()) / 1000
        )
      );
      setCooldownSeconds(remaining);
      setInfoMessage("A new reset OTP has been sent.");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to resend OTP.");
      }
    } finally {
      setIsResending(false);
    }
  };

  if (!hydrated) {
    return (
      <AdminAuthLayout
        title="Reset Password"
        subtitle="Checking reset session..."
      >
        <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
      </AdminAuthLayout>
    );
  }

  // Prompt user to restart forgot-password flow if no active reset challenge exists
  if (!challenge) {
    return (
      <AdminAuthLayout
        title="Reset Session Missing"
        subtitle="Please request a password reset OTP first."
      >
        <div className="space-y-4">
          <ErrorBanner
            title="No Active Reset Session"
            message="Please enter your admin email on the Forgot Password page first."
          />
          <Link href="/admin/forgot-password" className="block">
            <Button className="w-full">Go to Forgot Password</Button>
          </Link>
        </div>
      </AdminAuthLayout>
    );
  }

  return (
    <AdminAuthLayout
      title="Set New Password"
      subtitle={`Verify the OTP sent to ${challenge.email} and set a new password.`}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {challenge.deliveredVia === "dev_console" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
            <strong>Development Mode:</strong> Check the backend terminal log
            for your 6-digit password reset OTP.
          </div>
        )}

        {errorMessage && (
          <ErrorBanner title="Reset Failed" message={errorMessage} />
        )}

        {infoMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
            {infoMessage}
          </div>
        )}

        <Input
          label="6-Digit OTP Code"
          type="text"
          inputMode="numeric"
          maxLength={6}
          placeholder="123456"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
          error={fieldErrors.otp}
          className="text-center font-mono text-lg tracking-[0.35em]"
          required
        />

        <Input
          label="New Password"
          type="password"
          autoComplete="new-password"
          placeholder="Minimum 8 characters"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          error={fieldErrors.newPassword}
          required
        />

        <Input
          label="Confirm New Password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter new password"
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
          Reset Password
        </Button>

        <div className="flex items-center justify-between pt-1 text-sm">
          <Link
            href="/admin/login"
            className="font-medium text-slate-600 hover:text-slate-900"
          >
            &larr; Back to Login
          </Link>
          <button
            type="button"
            disabled={cooldownSeconds > 0 || isResending}
            onClick={() => void handleResend()}
            className="font-semibold text-emerald-700 hover:text-emerald-800 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {isResending
              ? "Sending..."
              : cooldownSeconds > 0
              ? `Resend in ${cooldownSeconds}s`
              : "Resend OTP"}
          </button>
        </div>
      </form>
    </AdminAuthLayout>
  );
}
