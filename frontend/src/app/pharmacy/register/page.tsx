"use client";

/**
 * Pharmacy Registration Page
 * Multi-section onboarding form for new pharmacy partners: owner credentials,
 * store details with optional map/GPS address resolution, Cloudinary uploads,
 * and subscription plan selection (free trial or SSLCommerz-paid).
 */

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { SslCommerzGatewayModal } from "@/components/payment/SslCommerzGatewayModal";

// Client-only dynamic import for Leaflet-based OpenStreetMap pin picker
const MapPinPicker = dynamic(
  () =>
    import("@/components/pharmacy/MapPinPicker").then(
      (mod) => mod.MapPinPicker
    ),
  { ssr: false }
);
import { Button } from "@/components/ui/Button";
import { ErrorBanner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { PaymentChannel } from "@/lib/orderApi";
import {
  PharmacyApplicationSummary,
  SubscriptionPlanItem,
  SubscriptionPlanKey,
  UploadedFileResponse,
  getPublicSubscriptionPlans,
  submitPharmacyApplication,
  uploadPharmacyLicenceFile,
  uploadPharmacyLogoFile,
} from "@/lib/pharmacyApplicationApi";

/**
 * Next.js page component: pharmacy register page.
 */
export default function PharmacyRegisterPage() {
  // Owner account fields
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Pharmacy store details
  const [pharmacyName, setPharmacyName] = useState("");
  const [address, setAddress] = useState("");
  const [licenceNumber, setLicenceNumber] = useState("");

  // Map location picker state
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [mapLat, setMapLat] = useState<number>(23.8103);
  const [mapLng, setMapLng] = useState<number>(90.4125);
  const [hasMapPin, setHasMapPin] = useState(false);
  const [resolvingAddress, setResolvingAddress] = useState(false);

  // Pin coordinates on map and reverse-geocode a human-readable address via Nominatim
  const reverseGeocodeCoordinates = async (lat: number, lng: number) => {
    setMapLat(lat);
    setMapLng(lng);
    setHasMapPin(true);
    setResolvingAddress(true);
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=en`
      );
      if (resp.ok) {
        const data = (await resp.json()) as { display_name?: string };
        if (data.display_name) {
          setAddress(data.display_name.slice(0, 390));
        }
      }
    } catch {
      // Keep manual address input if reverse geocoding is unavailable
    } finally {
      setResolvingAddress(false);
    }
  };

  // Capture browser GPS position, open the map picker, and resolve address
  const handleUseMyGps = () => {
    if (!navigator.geolocation) {
      setErrorMessage("Geolocation is not supported by your browser.");
      return;
    }
    setShowMapPicker(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void reverseGeocodeCoordinates(
          Number(pos.coords.latitude.toFixed(6)),
          Number(pos.coords.longitude.toFixed(6))
        );
      },
      () => {
        setErrorMessage(
          "Could not access your GPS location. Please pin your pharmacy on the map."
        );
      }
    );
  };

  // Cloudinary upload state for logo and licence documents
  const [logoUpload, setLogoUpload] = useState<UploadedFileResponse | null>(
    null
  );
  const [licenceUpload, setLicenceUpload] =
    useState<UploadedFileResponse | null>(null);
  const [licenceFileName, setLicenceFileName] = useState<string | null>(null);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingLicence, setUploadingLicence] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Validation errors, submission errors, and confirmation payload
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submittedApp, setSubmittedApp] =
    useState<PharmacyApplicationSummary | null>(null);

  // Subscription plans & SSLCommerz payment modal
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>([]);
  const [selectedPlan, setSelectedPlan] =
    useState<SubscriptionPlanKey>("free_trial");
  const [plansLoading, setPlansLoading] = useState(true);
  const [paymentSession, setPaymentSession] = useState<{
    transactionId: string;
    amount: number;
  } | null>(null);

  // Load available paid subscription plans on mount
  useEffect(() => {
    let active = true;
    getPublicSubscriptionPlans()
      .then((res) => {
        if (!active) return;
        setPlans(res.data.plans);
      })
      .catch(() => {
        if (!active) return;
        setPlans([]);
      })
      .finally(() => {
        if (active) setPlansLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Upload selected pharmacy logo to Cloudinary and clear logo validation error
  const handleLogoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setUploadingLogo(true);
    try {
      const res = await uploadPharmacyLogoFile(file);
      setLogoUpload(res.data);
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.logo;
        return next;
      });
    } catch (err) {
      setLogoUpload(null);
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to upload pharmacy logo."
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  // Upload pharmacy licence image/PDF to Cloudinary and clear licence validation error
  const handleLicenceChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setUploadingLicence(true);
    setLicenceFileName(file.name);
    try {
      const res = await uploadPharmacyLicenceFile(file);
      setLicenceUpload(res.data);
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.licence;
        return next;
      });
    } catch (err) {
      setLicenceUpload(null);
      setLicenceFileName(null);
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to upload pharmacy licence."
      );
    } finally {
      setUploadingLicence(false);
    }
  };

  // Validate all onboarding fields; submit free-trial applications directly or open SSLCommerz for paid plans
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const errors: Record<string, string> = {};
    if (ownerName.trim().length < 2) {
      errors.ownerName = "Owner name must be at least 2 characters.";
    }
    if (!email.trim() || !email.includes("@")) {
      errors.email = "Please enter a valid email address.";
    }
    if (phone.trim().length < 7) {
      errors.phone = "Please enter a valid phone number.";
    }
    if (password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    }
    if (password !== confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }
    if (pharmacyName.trim().length < 2) {
      errors.pharmacyName = "Pharmacy name must be at least 2 characters.";
    }
    if (address.trim().length < 5) {
      errors.address = "Please enter the full pharmacy address.";
    }
    if (licenceNumber.trim().length < 3) {
      errors.licenceNumber = "Please enter a valid licence number.";
    }
    if (!logoUpload) {
      errors.logo = "Please upload your pharmacy logo.";
    }
    if (!licenceUpload) {
      errors.licence = "Please upload your pharmacy licence (Image or PDF).";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});

    // Free-trial onboarding skips payment and submits immediately
    if (selectedPlan === "free_trial") {
      setSubmitting(true);
      try {
        const res = await submitPharmacyApplication({
          ownerName: ownerName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          pharmacyName: pharmacyName.trim(),
          address: address.trim(),
          ...(hasMapPin ? { latitude: mapLat, longitude: mapLng } : {}),
          licenceNumber: licenceNumber.trim(),
          licenceUrl: licenceUpload!.url,
          licencePublicId: licenceUpload!.publicId,
          licenceMimeType: licenceUpload!.mimeType,
          logoUrl: logoUpload!.url,
          logoPublicId: logoUpload!.publicId,
          subscriptionPlan: "free_trial",
        });
        setSubmittedApp(res.data.application);
      } catch (err) {
        if (err instanceof ApiClientError) {
          setErrorMessage(err.message);
        } else {
          setErrorMessage("Failed to submit pharmacy application.");
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Paid plan selected: initiate SSLCommerz modal session before submitting application
    const activePlan = plans.find((p) => p.key === selectedPlan);
    if (!activePlan) {
      setErrorMessage("Please select a subscription plan.");
      return;
    }

    const trxSuffix =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID().slice(0, 12).toUpperCase()
        : `${Date.now()}`;
    setPaymentSession({
      transactionId: `SUB-SSLC-${trxSuffix}`,
      amount: activePlan.price,
    });
  };

  // Complete pharmacy registration once SSLCommerz payment succeeds
  const handlePaymentConfirm = async (
    channel: PaymentChannel,
    paymentAccount: string
  ) => {
    if (!paymentSession) return;
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await submitPharmacyApplication({
        ownerName: ownerName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        pharmacyName: pharmacyName.trim(),
        address: address.trim(),
        ...(hasMapPin ? { latitude: mapLat, longitude: mapLng } : {}),
        licenceNumber: licenceNumber.trim(),
        licenceUrl: licenceUpload!.url,
        licencePublicId: licenceUpload!.publicId,
        licenceMimeType: licenceUpload!.mimeType,
        logoUrl: logoUpload!.url,
        logoPublicId: logoUpload!.publicId,
        subscriptionPlan: selectedPlan,
        paymentChannel: channel,
        paymentAccount,
        transactionId: paymentSession.transactionId,
      });

      setPaymentSession(null);
      setSubmittedApp(res.data.application);
    } catch (err) {
      setPaymentSession(null);
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to submit pharmacy application.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Post-submission confirmation view showing application ID and payment summary
  if (submittedApp) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
          <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-10">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-xl font-bold text-emerald-700">
                &#10003;
              </span>
              <div>
                <span className="inline-flex rounded-full bg-amber-100 px-3 py-0.5 text-xs font-semibold text-amber-800">
                  Status: {submittedApp.status.toUpperCase()}
                </span>
                <h1 className="mt-1 text-2xl font-bold text-slate-900">
                  Application Submitted Successfully
                </h1>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              Your pharmacy registration has been received and is currently
              pending Super Admin review. Once approved, your pharmacy will
              become active for nearby customer discovery.
            </p>

            <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Application ID
                </dt>
                <dd className="mt-1 font-mono text-xs font-semibold text-slate-800">
                  {submittedApp.id}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Pharmacy Name
                </dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {submittedApp.pharmacyName}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Owner Name
                </dt>
                <dd className="mt-1 text-sm text-slate-800">
                  {submittedApp.ownerName}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">Email</dt>
                <dd className="mt-1 text-sm text-slate-800">
                  {submittedApp.email}
                </dd>
              </div>
              {submittedApp.subscriptionPlanLabel && (
                <>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      Subscription Plan
                    </dt>
                    <dd className="mt-1 text-sm font-semibold text-emerald-700">
                      {submittedApp.subscriptionPlanLabel} &bull; ৳
                      {submittedApp.subscriptionAmount} (Paid)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">
                      Payment Transaction ID
                    </dt>
                    <dd className="mt-1 font-mono text-xs font-semibold text-slate-800">
                      {submittedApp.subscriptionTransactionId}
                    </dd>
                  </div>
                </>
              )}
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Licence Number
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {submittedApp.licenceNumber}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-500">
                  Submitted At
                </dt>
                <dd className="mt-1 text-sm text-slate-800">
                  {new Date(submittedApp.submittedAt).toLocaleString()}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/">
                <Button variant="outline">Back to Home</Button>
              </Link>
            </div>
          </div>
        </div>
      </BaseLayout>
    );
  }

  return (
    <BaseLayout>
      <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left info column */}
          <div className="space-y-6 lg:col-span-4">
            <div className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-6">
              <span className="inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                Pharmacy Onboarding
              </span>
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Register Your Pharmacy on PharmaLink
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Submit your pharmacy details and official licence for Super
                Admin verification. Approved pharmacies can manage inventory,
                delivery slabs up to 5 km, and live customer orders.
              </p>

              <ul className="mt-6 space-y-3 border-t border-emerald-100 pt-5 text-xs text-slate-700">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-600">1.</span>
                  <span>
                    Provide owner credentials (account starts in Pending state).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-600">2.</span>
                  <span>
                    Upload your pharmacy logo (JPG/PNG/WEBP, max 5 MB).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-emerald-600">3.</span>
                  <span>
                    Upload your valid pharmacy licence (Image or PDF, max 10
                    MB).
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right registration form */}
          <div className="lg:col-span-8">
            <form
              onSubmit={handleSubmit}
              className="space-y-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
              noValidate
            >
              {errorMessage && (
                <ErrorBanner
                  title="Registration Error"
                  message={errorMessage}
                />
              )}

              {/* Section 1: Owner Information */}
              <section className="space-y-4">
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="text-lg font-semibold text-slate-900">
                    1. Owner Information
                  </h2>
                  <p className="text-xs text-slate-500">
                    Used to create your Pharmacy Owner dashboard account.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Owner Full Name"
                    placeholder="e.g. Md. Karim Uddin"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    error={fieldErrors.ownerName}
                    required
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    placeholder="owner@pharmacy.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    error={fieldErrors.email}
                    required
                  />
                  <Input
                    label="Mobile Number"
                    type="tel"
                    placeholder="017XXXXXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    error={fieldErrors.phone}
                    required
                  />
                  <div className="hidden sm:block" />
                  <Input
                    label="Password"
                    type="password"
                    placeholder="Minimum 8 characters"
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
                </div>
              </section>

              {/* Section 2: Pharmacy Details */}
              <section className="space-y-4">
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="text-lg font-semibold text-slate-900">
                    2. Pharmacy Details
                  </h2>
                  <p className="text-xs text-slate-500">
                    Store details reviewed by Super Admin before approval.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Pharmacy Name"
                    placeholder="e.g. Green Life Pharmacy"
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    error={fieldErrors.pharmacyName}
                    required
                  />
                  <Input
                    label="Drug Licence Number"
                    placeholder="e.g. DGDA-123456"
                    value={licenceNumber}
                    onChange={(e) => setLicenceNumber(e.target.value)}
                    error={fieldErrors.licenceNumber}
                    required
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div className="flex-1 min-w-[240px]">
                      <Input
                        label="Full Pharmacy Address"
                        placeholder="House, Road, Area, City (or pick from map below)"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        error={fieldErrors.address}
                        required
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowMapPicker((prev) => !prev)}
                      >
                        {showMapPicker ? "Hide Map" : "Select from Map"}
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleUseMyGps}
                      >
                        Use GPS
                      </Button>
                    </div>
                  </div>

                  {showMapPicker && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-700">
                          Click or drag the green pin to select your pharmacy
                          address
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {resolvingAddress
                            ? "Detecting address..."
                            : hasMapPin
                            ? `${mapLat}, ${mapLng}`
                            : "Default: Dhaka"}
                        </span>
                      </div>
                      <MapPinPicker
                        latitude={mapLat}
                        longitude={mapLng}
                        onChange={(lat, lng) =>
                          void reverseGeocodeCoordinates(lat, lng)
                        }
                      />
                    </div>
                  )}
                </div>
              </section>

              {/* Section 3: Media & Licence Uploads */}
              <section className="space-y-4">
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="text-lg font-semibold text-slate-900">
                    3. Logo &amp; Licence Documents
                  </h2>
                  <p className="text-xs text-slate-500">
                    Files are securely stored on Cloudinary.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  {/* Logo Upload */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <label className="block text-sm font-medium text-slate-800">
                      Pharmacy Logo
                    </label>
                    <p className="mt-0.5 text-xs text-slate-500">
                      JPG, JPEG, PNG, or WEBP (max 5 MB)
                    </p>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleLogoChange(e)}
                      disabled={uploadingLogo}
                      className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:px-3 py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-700"
                    />
                    {uploadingLogo && (
                      <p className="mt-2 text-xs font-medium text-emerald-700">
                        Uploading logo...
                      </p>
                    )}
                    {logoUpload && (
                      <div className="mt-3 flex items-center gap-3 rounded-lg border border-emerald-200 bg-white p-2.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={logoUpload.url}
                          alt="Pharmacy logo preview"
                          className="h-12 w-12 rounded-lg object-cover"
                        />
                        <span className="text-xs font-semibold text-emerald-700">
                          Logo uploaded
                        </span>
                      </div>
                    )}
                    {fieldErrors.logo && (
                      <p className="mt-2 text-xs font-medium text-rose-600">
                        {fieldErrors.logo}
                      </p>
                    )}
                  </div>

                  {/* Licence Upload */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <label className="block text-sm font-medium text-slate-800">
                      Pharmacy Licence Document
                    </label>
                    <p className="mt-0.5 text-xs text-slate-500">
                      JPG, PNG, WEBP, or PDF (max 10 MB)
                    </p>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => void handleLicenceChange(e)}
                      disabled={uploadingLicence}
                      className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-900"
                    />
                    {uploadingLicence && (
                      <p className="mt-2 text-xs font-medium text-emerald-700">
                        Uploading licence...
                      </p>
                    )}
                    {licenceUpload && (
                      <div className="mt-3 rounded-lg border border-emerald-200 bg-white p-2.5">
                        {licenceUpload.mimeType === "application/pdf" ? (
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-semibold text-slate-800">
                              PDF: {licenceFileName ?? "Licence.pdf"}
                            </span>
                            <a
                              href={licenceUpload.url}
                              target="_blank"
                              rel="noreferrer"
                              className="font-semibold text-emerald-700 underline"
                            >
                              View
                            </a>
                          </div>
                        ) : (
                          <div className="flex items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={licenceUpload.url}
                              alt="Pharmacy licence preview"
                              className="h-12 w-12 rounded-lg object-cover"
                            />
                            <span className="text-xs font-semibold text-emerald-700">
                              Licence uploaded
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    {fieldErrors.licence && (
                      <p className="mt-2 text-xs font-medium text-rose-600">
                        {fieldErrors.licence}
                      </p>
                    )}
                  </div>
                </div>
              </section>

              {/* Section 4: Subscription Plan Selection */}
              <section className="space-y-4">
                <div className="border-b border-slate-100 pb-2">
                  <h2 className="text-lg font-semibold text-slate-900">
                    4. Choose Subscription Plan
                  </h2>
                  <p className="text-xs text-slate-500">
                    Every new pharmacy gets the <strong>1st Month FREE</strong>!
                    Start with a 1-Month Free Trial, or choose a paid plan to get
                    1 extra bonus month added automatically.
                  </p>
                </div>

                {plansLoading ? (
                  <p className="text-xs text-slate-500">
                    Loading subscription plans...
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {/* Free Trial Card */}
                    <button
                      type="button"
                      onClick={() => setSelectedPlan("free_trial")}
                      className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                        selectedPlan === "free_trial"
                          ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-200"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900">
                            Free Trial
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            1st Month Free
                          </span>
                        </div>
                        <p className="mt-2 text-2xl font-extrabold text-emerald-700">
                          ৳0
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          Try PharmaLink free for 1 full month. No payment
                          needed now.
                        </p>
                      </div>
                      <p className="mt-3 text-[11px] font-semibold text-emerald-700">
                        Total: 1 Month (30 days)
                      </p>
                    </button>

                    {/* Paid Plans with +1 Month Free Bonus */}
                    {plans.map((plan) => {
                      const isSelected = selectedPlan === plan.key;
                      const bonusLabel =
                        plan.key === "1_month"
                          ? "Total: 2 Months (1+1 Free)"
                          : plan.key === "6_months"
                          ? "Total: 7 Months (6+1 Free)"
                          : "Total: 1 Year 1 Month (12+1 Free)";
                      return (
                        <button
                          key={plan.key}
                          type="button"
                          onClick={() => setSelectedPlan(plan.key)}
                          className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-all ${
                            isSelected
                              ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-200"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-bold text-slate-900">
                                {plan.label}
                              </span>
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                +1 Mo Free
                              </span>
                            </div>
                            <p className="mt-2 text-2xl font-extrabold text-emerald-700">
                              ৳{plan.price}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              {plan.description}
                            </p>
                          </div>
                          <p className="mt-3 text-[11px] font-semibold text-emerald-700">
                            {bonusLabel}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Form Footer: Status Check Link & Submit/Pay Trigger */}
              <div className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 text-xs text-slate-500">
                  <p>
                    Your application will be reviewed by Super Admin before your
                    store goes live.
                  </p>
                  <p>
                    Already applied?{" "}
                    <Link
                      href="/pharmacy/status"
                      className="font-semibold text-emerald-700 hover:underline"
                    >
                      Check application status or resubmit
                    </Link>
                  </p>
                </div>
                <Button
                  type="submit"
                  size="lg"
                  isLoading={submitting}
                  disabled={uploadingLogo || uploadingLicence || plansLoading}
                >
                  {selectedPlan === "free_trial"
                    ? "Start 1-Month Free Trial & Submit"
                    : (() => {
                        const p = plans.find((item) => item.key === selectedPlan);
                        return p
                          ? `Pay ৳${p.price} & Complete Registration`
                          : "Pay & Complete Registration";
                      })()}
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* SSLCommerz Payment Modal for Paid Subscription Plans */}
      {paymentSession && (
        <SslCommerzGatewayModal
          transactionId={paymentSession.transactionId}
          amount={paymentSession.amount}
          pharmacyName={pharmacyName.trim() || "PharmaLink Subscription"}
          processing={submitting}
          onConfirm={handlePaymentConfirm}
          onCancel={() => {
            setPaymentSession(null);
            setErrorMessage(
              "Subscription payment was cancelled. Complete payment to submit your registration."
            );
          }}
        />
      )}
    </BaseLayout>
  );
}
