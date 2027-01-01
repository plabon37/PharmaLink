"use client";

// Super Admin OTP verification page: verifies the 6-digit login OTP and navigates to /admin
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
  resendAdminOtp,
  verifyAdminOtp,
} from "@/lib/authApi";

interface StoredChallenge extends OtpChallengeResponse {
  email: string;
}

/**
 * Next.js page component: admin verify otp page.
 */
export default function AdminVerifyOtpPage() {
  const router = useRouter();

  // Challenge state, OTP input, and resend cooldown tracking
  const [challenge, setChallenge] = useState<StoredChallenge | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | undefined>();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  // Hydrate OTP challenge metadata from sessionStorage and compute resend cooldown
  useEffect(() => {
    const raw = sessionStorage.getItem("admin_login_otp_challenge");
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

  // Tick down resend cooldown timer every second
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [cooldownSeconds]);

  // Verify 6-digit OTP against backend and enter Super Admin dashboard
  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setErrorMessage(null);
    setInfoMessage(null);

    if (!/^\d{6}$/.test(otp.trim())) {
      setOtpError("Please enter the 6-digit numeric OTP code.");
      return;
    }

    setOtpError(undefined);
    setIsVerifying(true);

    try {
      await verifyAdminOtp(challenge.challengeToken, otp.trim());
      sessionStorage.removeItem("admin_login_otp_challenge");
      router.replace("/admin");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("OTP verification failed. Please try again.");
      }
    } finally {
      setIsVerifying(false);
    }
  };

  // Resend a new 6-digit login OTP once cooldown finishes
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
        "admin_login_otp_challenge",
        JSON.stringify(updated)
      );
      const remaining = Math.max(
        0,
        Math.ceil(
          (new Date(updated.resendAvailableAt).getTime() - Date.now()) / 1000
        )
      );
      setCooldownSeconds(remaining);
      setInfoMessage("A new 6-digit OTP has been sent.");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to resend OTP. Please try again.");
      }
    } finally {
      setIsResending(false);
    }
  };

  if (!hydrated) {
    return (
      <AdminAuthLayout
        title="Verify Login OTP"
        subtitle="Checking verification session..."
      >
        <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
      </AdminAuthLayout>
    );
  }

  // Fallback when user lands directly without a stored login OTP challenge
  if (!challenge) {
    return (
      <AdminAuthLayout
        title="Verification Session Missing"
        subtitle="Please start from the Super Admin login page."
      >
        <div className="space-y-4">
          <ErrorBanner
            title="No Active OTP Session"
            message="Your login verification session was not found or has expired."
          />
          <Link href="/admin/login" className="block">
            <Button className="w-full">Go to Admin Login</Button>
          </Link>
        </div>
      </AdminAuthLayout>
    );
  }

  return (
    <AdminAuthLayout
      title="Verify Email OTP"
      subtitle={`Enter the 6-digit code sent to ${challenge.email}.`}
    >
      <form onSubmit={handleVerify} className="space-y-5" noValidate>
        {challenge.deliveredVia === "dev_console" && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800">
            <strong>Development Mode:</strong> SMTP is not configured in{" "}
            <code>backend/.env</code>. Check the backend terminal log for your
            6-digit OTP code.
          </div>
        )}

        {errorMessage && (
          <ErrorBanner title="Verification Failed" message={errorMessage} />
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
          error={otpError}
          className="text-center font-mono text-lg tracking-[0.35em]"
          required
        />

        <Button
          type="submit"
          size="lg"
          isLoading={isVerifying}
          className="w-full"
        >
          Verify &amp; Open Dashboard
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
