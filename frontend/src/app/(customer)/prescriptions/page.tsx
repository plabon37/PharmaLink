"use client";

// Customer prescriptions page: upload prescription images for Gemini AI doctor-name verification,
// inspect upload history, retry failed AI checks, re-upload, or delete prescriptions.
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { CustomerPortalNav } from "@/components/customer/CustomerPortalNav";
import { Button } from "@/components/ui/Button";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
} from "@/components/ui/Feedback";
import { ApiClientError } from "@/lib/api";
import { getCustomerProfile } from "@/lib/customerApi";
import {
  PrescriptionRecord,
  deletePrescription,
  listMyPrescriptions,
  retryPrescription,
  uploadPrescriptionFile,
} from "@/lib/prescriptionApi";

/**
 * Next.js page component: customer prescriptions page.
 */
export default function CustomerPrescriptionsPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Page and prescription action state
  const [loading, setLoading] = useState(true);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [uploading, setUploading] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reuploadTargetId, setReuploadTargetId] = useState<string | undefined>();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Refresh prescription list from API
  const reloadHistory = useCallback(async () => {
    const res = await listMyPrescriptions();
    setPrescriptions(res.data.prescriptions);
  }, []);

  // Verify customer session and load prescription history on mount
  useEffect(() => {
    let active = true;

    Promise.all([getCustomerProfile(), listMyPrescriptions()])
      .then(([, rxRes]) => {
        if (!active) return;
        setPrescriptions(rxRes.data.prescriptions);
      })
      .catch(() => {
        if (!active) return;
        router.replace("/login?redirect=/prescriptions");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  // Upload selected image (or replace an existing declined/errored prescription) and inspect AI result
  const handleFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const res = await uploadPrescriptionFile(file, reuploadTargetId);
      const rx = res.data.prescription;
      setReuploadTargetId(undefined);
      await reloadHistory();

      if (rx.status === "auto_approved") {
        setStatusMessage(
          `${rx.statusLabel} — Detected Doctor: ${rx.detectedDoctorName}`
        );
      } else {
        setErrorMessage(
          rx.declineReason ?? "Prescription could not be approved."
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to upload prescription."
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Re-run AI verification on a prescription whose prior analysis errored
  const handleRetry = async (id: string) => {
    setRetryingId(id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await retryPrescription(id);
      const rx = res.data.prescription;
      await reloadHistory();
      if (rx.status === "auto_approved") {
        setStatusMessage(
          `${rx.statusLabel} — Detected Doctor: ${rx.detectedDoctorName}`
        );
      } else {
        setErrorMessage(
          rx.declineReason ?? "Retry did not detect a doctor name."
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Retry failed."
      );
    } finally {
      setRetryingId(null);
    }
  };

  // Open hidden file picker, optionally targeting an existing record for replacement
  const triggerReupload = (previousId?: string) => {
    setReuploadTargetId(previousId);
    fileInputRef.current?.click();
  };

  // Delete a prescription record after confirmation
  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this prescription?")) return;
    setDeletingId(id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await deletePrescription(id);
      setPrescriptions((prev) => prev.filter((item) => item.id !== id));
      setStatusMessage("Prescription deleted.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to delete prescription."
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
          <LoadingSpinner label="Loading prescriptions..." />
        </div>
      </BaseLayout>
    );
  }

  return (
    <BaseLayout>
      <div className="mx-auto w-full max-w-[1440px] space-y-8 px-4 py-8 sm:px-6 lg:px-10">
        <CustomerPortalNav />

        {/* Page header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              My Prescriptions (AI Doctor-Name Check)
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Upload a clear prescription image. Google Gemini detects the
              doctor&apos;s name for demo ordering.
            </p>
          </div>
          <Link href="/cart">
            <Button variant="outline" size="sm">
              View Cart
            </Button>
          </Link>
        </div>

        {/* Upload Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Upload Prescription
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Supported formats: JPG, JPEG, PNG, WEBP (max 5 MB). Unlimited
                re-upload attempts allowed.
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handleFileSelected(e)}
                className="hidden"
              />
              <Button
                size="lg"
                isLoading={uploading}
                onClick={() => triggerReupload(undefined)}
              >
                {uploading
                  ? "Analyzing with Gemini AI..."
                  : "Upload Prescription Image"}
              </Button>
            </div>
          </div>

          <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <strong>Notice:</strong> Automated doctor-name detection is a demo
            workflow rule and does not verify clinical validity or legal
            prescription authenticity.
          </p>
        </section>

        {/* Feedback messages */}
        {statusMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <ErrorBanner title="Prescription Notice" message={errorMessage} />
        )}

        {/* History */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">
            Upload History ({prescriptions.length})
          </h2>

          {prescriptions.length === 0 ? (
            <EmptyState
              title="No Prescriptions Uploaded Yet"
              description="Upload a prescription above when ordering prescription-required medicines."
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {prescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="space-y-3">
                    <div className="overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rx.imageUrl}
                        alt="Uploaded prescription"
                        className="h-48 w-full object-cover"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          rx.status === "auto_approved"
                            ? "bg-emerald-100 text-emerald-800"
                            : rx.status === "error"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {rx.statusLabel}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(rx.uploadedAt).toLocaleString()}
                      </span>
                    </div>

                    {rx.detectedDoctorName && (
                      <p className="text-xs font-medium text-emerald-800">
                        Detected Doctor:{" "}
                        <strong>{rx.detectedDoctorName}</strong>
                      </p>
                    )}

                    {rx.declineReason && (
                      <p className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                        {rx.declineReason}
                      </p>
                    )}
                  </div>

                  {/* Card actions: retry, re-upload, or delete */}
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    {rx.status === "error" && (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={retryingId === rx.id}
                        onClick={() => void handleRetry(rx.id)}
                      >
                        Retry AI
                      </Button>
                    )}
                    {rx.status !== "auto_approved" && (
                      <Button
                        size="sm"
                        disabled={uploading}
                        onClick={() => triggerReupload(rx.id)}
                      >
                        Re-upload
                      </Button>
                    )}
                    <Button
                      variant="danger"
                      size="sm"
                      isLoading={deletingId === rx.id}
                      onClick={() => void handleDelete(rx.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </BaseLayout>
  );
}
