"use client";

/**
 * Pharmacy Application Status & Resubmission Page
 * Lets applicants look up their onboarding application status by email/password
 * and edit/resubmit rejected applications with an updated subscription plan.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { SslCommerzGatewayModal } from "@/components/payment/SslCommerzGatewayModal";
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { PaymentChannel } from "@/lib/orderApi";
import {
  PharmacyApplicationSummary,
  SubscriptionPlanItem,
  SubscriptionPlanKey,
  checkPharmacyApplicationStatus,
  getPublicSubscriptionPlans,
  resubmitPharmacyApplication,
  uploadPharmacyLicenceFile,
  uploadPharmacyLogoFile,
} from "@/lib/pharmacyApplicationApi";

/**
 * Next.js page component: pharmacy application status page.
 */
export default function PharmacyApplicationStatusPage() {
  // Lookup credentials and fetched application record
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checking, setChecking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [application, setApplication] =
    useState<PharmacyApplicationSummary | null>(null);

  // Resubmit editable fields
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [pharmacyName, setPharmacyName] = useState("");
  const [address, setAddress] = useState("");
  const [licenceNumber, setLicenceNumber] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [logoPublicId, setLogoPublicId] = useState("");
  const [licenceUrl, setLicenceUrl] = useState("");
  const [licencePublicId, setLicencePublicId] = useState("");
  const [licenceMimeType, setLicenceMimeType] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingLicence, setUploadingLicence] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Subscription plan & SSLCommerz session state for rejected-application re-appeal
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>([]);
  const [selectedPlan, setSelectedPlan] =
    useState<SubscriptionPlanKey>("free_trial");
  const [paymentSession, setPaymentSession] = useState<{
    transactionId: string;
    amount: number;
  } | null>(null);

  // Load public subscription plans on mount for potential re-appeal selection
  useEffect(() => {
    getPublicSubscriptionPlans()
      .then((res) => setPlans(res.data.plans))
      .catch(() => {});
  }, []);

  // Verify credentials, fetch application status, and prefill editable resubmission fields
  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setChecking(true);

    try {
      const res = await checkPharmacyApplicationStatus(email.trim(), password);
      const app = res.data.application;
      setApplication(app);
      setOwnerName(app.ownerName);
      setPhone(app.phone);
      setPharmacyName(app.pharmacyName);
      setAddress(app.address);
      setLicenceNumber(app.licenceNumber);
      setLogoUrl(app.logoUrl);
      setLogoPublicId(app.logoPublicId ?? "");
      setLicenceUrl(app.licenceUrl);
      setLicencePublicId(app.licencePublicId ?? "");
      setLicenceMimeType(app.licenceMimeType);
    } catch (err) {
      setApplication(null);
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Unable to check application status."
      );
    } finally {
      setChecking(false);
    }
  };

  // Upload replacement pharmacy logo for rejected application resubmission
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setErrorMessage(null);
    try {
      const res = await uploadPharmacyLogoFile(file);
      setLogoUrl(res.data.url);
      setLogoPublicId(res.data.publicId);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Logo upload failed."
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  // Upload replacement pharmacy licence document (image or PDF)
  const handleLicenceUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLicence(true);
    setErrorMessage(null);
    try {
      const res = await uploadPharmacyLicenceFile(file);
      setLicenceUrl(res.data.url);
      setLicencePublicId(res.data.publicId);
      setLicenceMimeType(res.data.mimeType);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Licence upload failed."
      );
    } finally {
      setUploadingLicence(false);
    }
  };

  // Submit the updated application payload (with optional payment info) to the backend
  const submitResubmitRequest = async (payment?: {
    channel: PaymentChannel;
    account: string;
    transactionId: string;
  }) => {
    if (!application) return;
    setResubmitting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const res = await resubmitPharmacyApplication(application.id, {
        email: email.trim(),
        password,
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        pharmacyName: pharmacyName.trim(),
        address: address.trim(),
        licenceNumber: licenceNumber.trim(),
        licenceUrl,
        licencePublicId,
        licenceMimeType,
        logoUrl,
        logoPublicId,
        subscriptionPlan: selectedPlan,
        ...(payment
          ? {
              paymentChannel: payment.channel,
              paymentAccount: payment.account,
              transactionId: payment.transactionId,
            }
          : {}),
      });
      setPaymentSession(null);
      setApplication(res.data.application);
      setSuccessMessage(
        "Your updated application has been resubmitted for Super Admin review."
      );
    } catch (err) {
      setPaymentSession(null);
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to resubmit application."
      );
    } finally {
      setResubmitting(false);
    }
  };

  // Route resubmission either directly (free trial) or through SSLCommerz gateway modal (paid plans)
  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!application) return;

    if (selectedPlan === "free_trial") {
      await submitResubmitRequest();
      return;
    }

    const activePlan = plans.find((p) => p.key === selectedPlan);
    if (!activePlan) {
      setErrorMessage("Please select a subscription plan.");
      return;
    }

    const suffix =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().slice(0, 12).toUpperCase()
        : `${Date.now()}`;
    setPaymentSession({
      transactionId: `SUB-REAPP-${suffix}`,
      amount: activePlan.price,
    });
  };

  return (
    <BaseLayout>
      <div className="mx-auto w-full max-w-4xl space-y-8 px-4 py-8 sm:px-6 lg:py-12">
        {/* Application Lookup Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <h1 className="text-2xl font-bold text-slate-900">
            Pharmacy Application Status &amp; Resubmission
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Check your pharmacy registration status or update and resubmit if
            your application was rejected.
          </p>

          <form
            onSubmit={handleCheck}
            className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3 sm:items-end"
          >
            <Input
              label="Registered Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Button type="submit" isLoading={checking}>
              Check Status
            </Button>
          </form>

          {errorMessage && (
            <div className="mt-5">
              <ErrorBanner title="Error" message={errorMessage} />
            </div>
          )}

          {successMessage && (
            <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
              {successMessage}
            </div>
          )}
        </div>

        {/* Application Status Result & Rejected Re-appeal Form */}
        {application && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {application.pharmacyName}
                </h2>
                <p className="text-xs text-slate-500">
                  Submitted on{" "}
                  {new Date(application.submittedAt).toLocaleString()}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${
                  application.isSuspended
                    ? "bg-rose-100 text-rose-800"
                    : application.status === "approved"
                    ? "bg-emerald-100 text-emerald-800"
                    : application.status === "rejected"
                    ? "bg-rose-100 text-rose-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {application.isSuspended ? "suspended" : application.status}
              </span>
            </div>

            {/* Rejected applications show the editable re-appeal form; others show status summary */}
            {application.status === "rejected" ? (
              <form onSubmit={handleResubmit} className="mt-6 space-y-5">
                {application.rejectionReason && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                    <strong>Super Admin Rejection Reason:</strong>{" "}
                    {application.rejectionReason}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Owner Name"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    required
                  />
                  <Input
                    label="Phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                  <Input
                    label="Pharmacy Name"
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    required
                  />
                  <Input
                    label="Licence Number"
                    value={licenceNumber}
                    onChange={(e) => setLicenceNumber(e.target.value)}
                    required
                  />
                </div>

                <Input
                  label="Full Pharmacy Address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold text-slate-800">
                      Update Logo (Optional)
                    </p>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleLogoUpload(e)}
                      disabled={uploadingLogo}
                      className="mt-2 block w-full text-xs"
                    />
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-semibold text-slate-800">
                      Update Licence Document (Optional)
                    </p>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => void handleLicenceUpload(e)}
                      disabled={uploadingLicence}
                      className="mt-2 block w-full text-xs"
                    />
                  </div>
                </div>

                {/* Subscription Plan Selection for Resubmission */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-sm font-bold text-slate-900">
                    Select Subscription Plan for Re-appeal
                  </p>
                  <p className="text-xs text-slate-500">
                    Previous payment (if any) was refunded upon rejection. Choose
                    a plan below to resubmit.
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => setSelectedPlan("free_trial")}
                      className={`rounded-xl border p-3 text-left text-xs transition-all ${
                        selectedPlan === "free_trial"
                          ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-200"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <p className="font-bold text-slate-900">Free Trial</p>
                      <p className="mt-1 text-base font-extrabold text-emerald-700">
                        ৳0
                      </p>
                      <p className="text-[11px] text-slate-500">1 Month (30d)</p>
                    </button>
                    {plans.map((plan) => (
                      <button
                        key={plan.key}
                        type="button"
                        onClick={() => setSelectedPlan(plan.key)}
                        className={`rounded-xl border p-3 text-left text-xs transition-all ${
                          selectedPlan === plan.key
                            ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-200"
                            : "border-slate-200 bg-white hover:bg-slate-50"
                        }`}
                      >
                        <p className="font-bold text-slate-900">{plan.label}</p>
                        <p className="mt-1 text-base font-extrabold text-emerald-700">
                          ৳{plan.price}
                        </p>
                        <p className="text-[11px] text-emerald-700">
                          +1 Month Free Bonus
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  isLoading={resubmitting}
                  disabled={uploadingLogo || uploadingLicence}
                >
                  {selectedPlan === "free_trial"
                    ? "Resubmit with 1-Month Free Trial"
                    : (() => {
                        const p = plans.find((item) => item.key === selectedPlan);
                        return p
                          ? `Pay ৳${p.price} & Resubmit Application`
                          : "Pay & Resubmit Application";
                      })()}
                </Button>
              </form>
            ) : (
              <p
                className={`mt-4 text-sm ${
                  application.isSuspended
                    ? "font-medium text-rose-700"
                    : "text-slate-600"
                }`}
              >
                {application.isSuspended
                  ? "Your pharmacy account is currently suspended by Super Admin. Please contact support for reactivation."
                  : application.status === "approved"
                  ? "Congratulations! Your pharmacy application is approved."
                  : "Your application is currently waiting for Super Admin review."}
              </p>
            )}
          </div>
        )}

        <div className="text-center text-sm">
          <Link
            href="/pharmacy/register"
            className="font-semibold text-emerald-700 hover:text-emerald-800"
          >
            &larr; Back to Pharmacy Registration
          </Link>
        </div>
      </div>

      {/* SSLCommerz Payment Modal for Paid Plan Resubmissions */}
      {paymentSession && (
        <SslCommerzGatewayModal
          transactionId={paymentSession.transactionId}
          amount={paymentSession.amount}
          pharmacyName={pharmacyName.trim() || "PharmaLink Resubmission"}
          processing={resubmitting}
          onConfirm={(channel, account) =>
            submitResubmitRequest({
              channel,
              account,
              transactionId: paymentSession.transactionId,
            })
          }
          onCancel={() => {
            setPaymentSession(null);
            setErrorMessage("Payment cancelled. Complete payment to resubmit.");
          }}
        />
      )}
    </BaseLayout>
  );
}
