/**
 * Reusable password-change form card shared across Customer, Pharmacy, and Admin
 * account settings pages with client-side validation and feedback banners.
 */
"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { changePassword } from "@/lib/authApi";

/**
 * React UI component: change password card. Used in: page.tsx, page.tsx, page.tsx.
 */
export function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Validate new password length/confirmation before calling the change-password API
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (newPassword.length < 6) {
      setErrorMessage("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("New password and confirm password do not match.");
      return;
    }

    setSaving(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMessage("Password changed successfully.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to change password."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-white/75 bg-white/75 p-6 shadow-sm backdrop-blur-md"
    >
      {/* Card Heading */}
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Change Password</h2>
        <p className="text-xs text-slate-500">
          Update your account password anytime using your current password.
        </p>
      </div>

      {/* Inline Status Feedback */}
      {errorMessage && <ErrorBanner title="Password Update Failed" message={errorMessage} />}
      {successMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
          {successMessage}
        </div>
      )}

      {/* Password Fields */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Input
          label="Current Password"
          type="password"
          autoComplete="current-password"
          placeholder="Current password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
        <Input
          label="New Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 6 characters"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
        <Input
          label="Confirm New Password"
          type="password"
          autoComplete="new-password"
          placeholder="Re-enter new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />
      </div>

      <Button type="submit" isLoading={saving}>
        Update Password
      </Button>
    </form>
  );
}
