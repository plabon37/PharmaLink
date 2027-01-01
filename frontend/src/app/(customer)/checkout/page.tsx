"use client";

// Checkout page: manages saved/new delivery address selection, 5 km distance & delivery charge
// calculation via map pin/GPS, inline prescription verification, and handoff to payment.
import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, LoadingSpinner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { CheckoutSummary, getCheckoutSummary } from "@/lib/checkoutApi";
import {
  CustomerAddress,
  getCustomerProfile,
  listCustomerAddresses,
} from "@/lib/customerApi";
import {
  PrescriptionRecord,
  deletePrescription,
  listMyPrescriptions,
  uploadPrescriptionFile,
} from "@/lib/prescriptionApi";

// Client-only map pin picker for 5 km radius distance calculation
const MapPinPicker = dynamic(
  () =>
    import("@/components/pharmacy/MapPinPicker").then(
      (mod) => mod.MapPinPicker
    ),
  { ssr: false }
);

/**
 * Next.js page component: checkout page.
 */
export default function CheckoutPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [summary, setSummary] = useState<CheckoutSummary | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionRecord[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Address Mode
  const [addressMode, setAddressMode] = useState<"saved" | "new">("saved");
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");

  // New Address Fields
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [division, setDivision] = useState("");
  const [district, setDistrict] = useState("");
  const [area, setArea] = useState("");
  const [houseRoad, setHouseRoad] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");

  // Delivery Map Pin (for distance calc)
  const [pinLat, setPinLat] = useState<number>(23.8103);
  const [pinLng, setPinLng] = useState<number>(90.4125);
  const [hasPin, setHasPin] = useState(false);
  const [showMap, setShowMap] = useState(false);

  // Prescription Selection
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState("");
  const [uploadingRx, setUploadingRx] = useState(false);
  const [rxMessage, setRxMessage] = useState<string | null>(null);

  // Query backend for live checkout subtotal, distance, delivery fee, and prescription check
  const runSummaryCalculation = useCallback(
    async (opts: {
      mode: "saved" | "new";
      addrId: string;
      lat?: number;
      lng?: number;
      rxId?: string;
      newAddr?: {
        fullName: string;
        mobile: string;
        division: string;
        district: string;
        area: string;
        houseRoad: string;
        fullAddress: string;
        deliveryInstructions: string;
      };
    }) => {
      setCalculating(true);
      setErrorMessage(null);
      try {
        const payload =
          opts.mode === "saved" && opts.addrId
            ? {
                addressId: opts.addrId,
                ...(opts.lat !== undefined && opts.lng !== undefined
                  ? { latitude: opts.lat, longitude: opts.lng }
                  : {}),
                ...(opts.rxId ? { prescriptionId: opts.rxId } : {}),
              }
            : opts.mode === "new" &&
              opts.newAddr &&
              opts.newAddr.fullName.trim().length >= 2 &&
              opts.newAddr.fullAddress.trim().length >= 5 &&
              opts.lat !== undefined &&
              opts.lng !== undefined
            ? {
                newAddress: {
                  ...opts.newAddr,
                  latitude: opts.lat,
                  longitude: opts.lng,
                },
                ...(opts.rxId ? { prescriptionId: opts.rxId } : {}),
              }
            : {
                ...(opts.lat !== undefined && opts.lng !== undefined
                  ? { latitude: opts.lat, longitude: opts.lng }
                  : {}),
                ...(opts.rxId ? { prescriptionId: opts.rxId } : {}),
              };

        const res = await getCheckoutSummary(payload);
        setSummary(res.data.summary);
      } catch (err) {
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Unable to calculate checkout summary."
        );
      } finally {
        setCalculating(false);
      }
    },
    []
  );

  // Load profile, saved addresses, and prescriptions on mount; restore default pin and recalculate summary
  useEffect(() => {
    let active = true;

    Promise.all([
      getCustomerProfile(),
      listCustomerAddresses(),
      listMyPrescriptions(),
    ])
      .then(async ([profRes, addrRes, rxRes]) => {
        if (!active) return;
        const user = profRes.data.user;
        const savedList = addrRes.data.addresses;
        const rxList = rxRes.data.prescriptions;

        setAddresses(savedList);
        setPrescriptions(rxList);
        setFullName(user.name);
        setMobile(user.mobile ?? "");

        const defaultAddr =
          savedList.find((a) => a.isDefault) ?? savedList[0] ?? null;

        let initLat: number | undefined;
        let initLng: number | undefined;

        if (
          defaultAddr &&
          defaultAddr.latitude !== null &&
          defaultAddr.longitude !== null
        ) {
          initLat = defaultAddr.latitude;
          initLng = defaultAddr.longitude;
        } else {
          try {
            const stored = localStorage.getItem("pharmalink_customer_location");
            if (stored) {
              const parsed = JSON.parse(stored) as {
                lat?: number;
                lng?: number;
              };
              if (
                typeof parsed.lat === "number" &&
                typeof parsed.lng === "number"
              ) {
                initLat = parsed.lat;
                initLng = parsed.lng;
              }
            }
          } catch {
            // ignore
          }
        }

        if (initLat !== undefined && initLng !== undefined) {
          setPinLat(initLat);
          setPinLng(initLng);
          setHasPin(true);
        }

        const approvedRx = rxList.find((r) => r.status === "auto_approved");
        if (approvedRx) {
          setSelectedPrescriptionId(approvedRx.id);
        }

        if (defaultAddr) {
          setAddressMode("saved");
          setSelectedAddressId(defaultAddr.id);
        } else {
          setAddressMode("new");
        }

        await runSummaryCalculation({
          mode: defaultAddr ? "saved" : "new",
          addrId: defaultAddr?.id ?? "",
          lat: initLat,
          lng: initLng,
          rxId: approvedRx?.id,
        });
      })
      .catch(() => {
        if (!active) return;
        router.replace("/login?redirect=/checkout");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router, runSummaryCalculation]);

  // Select a saved address and recalculate delivery charge using its coordinates or current pin
  const handleSelectAddress = (addr: CustomerAddress) => {
    setAddressMode("saved");
    setSelectedAddressId(addr.id);
    const lat = addr.latitude ?? (hasPin ? pinLat : undefined);
    const lng = addr.longitude ?? (hasPin ? pinLng : undefined);
    if (addr.latitude !== null && addr.longitude !== null) {
      setPinLat(addr.latitude);
      setPinLng(addr.longitude);
      setHasPin(true);
    }
    void runSummaryCalculation({
      mode: "saved",
      addrId: addr.id,
      lat,
      lng,
      rxId: selectedPrescriptionId || undefined,
    });
  };

  // Capture browser GPS position, reveal map, and recalculate delivery summary
  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setErrorMessage("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setPinLat(lat);
        setPinLng(lng);
        setHasPin(true);
        setShowMap(true);
        void runSummaryCalculation({
          mode: addressMode,
          addrId: selectedAddressId,
          lat,
          lng,
          rxId: selectedPrescriptionId || undefined,
          newAddr:
            addressMode === "new"
              ? {
                  fullName,
                  mobile,
                  division,
                  district,
                  area,
                  houseRoad,
                  fullAddress,
                  deliveryInstructions,
                }
              : undefined,
        });
      },
      () => {
        setErrorMessage("Could not get GPS location. Please pick on the map.");
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  // Apply manually pinned map coordinates and recalculate distance/delivery fee
  const handleApplyPin = () => {
    setHasPin(true);
    void runSummaryCalculation({
      mode: addressMode,
      addrId: selectedAddressId,
      lat: pinLat,
      lng: pinLng,
      rxId: selectedPrescriptionId || undefined,
      newAddr:
        addressMode === "new"
          ? {
              fullName,
              mobile,
              division,
              district,
              area,
              houseRoad,
              fullAddress,
              deliveryInstructions,
            }
          : undefined,
    });
  };

  // Upload a prescription directly from checkout and re-validate cart medicines against it
  const handleUploadRxInline = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingRx(true);
    setErrorMessage(null);
    setRxMessage(null);
    try {
      const res = await uploadPrescriptionFile(file);
      const rx = res.data.prescription;
      setPrescriptions((prev) => [rx, ...prev]);
      if (rx.status === "auto_approved") {
        setSelectedPrescriptionId(rx.id);
        setRxMessage(
          `${rx.statusLabel} (Doctor: ${rx.detectedDoctorName})`
        );
        await runSummaryCalculation({
          mode: addressMode,
          addrId: selectedAddressId,
          lat: hasPin ? pinLat : undefined,
          lng: hasPin ? pinLng : undefined,
          rxId: rx.id,
          newAddr:
            addressMode === "new"
              ? {
                  fullName,
                  mobile,
                  division,
                  district,
                  area,
                  houseRoad,
                  fullAddress,
                  deliveryInstructions,
                }
              : undefined,
        });
      } else {
        setErrorMessage(
          rx.declineReason ?? "Prescription declined. Please re-upload."
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Prescription upload failed."
      );
    } finally {
      setUploadingRx(false);
    }
  };

  // Validate address/pin/prescription requirements, persist verified summary, and proceed to payment
  const handleConfirmOrder = async () => {
    if (!summary) return;
    setErrorMessage(null);

    const newAddrPayload =
      addressMode === "new"
        ? {
            fullName: fullName.trim(),
            mobile: mobile.trim(),
            division: division.trim(),
            district: district.trim(),
            area: area.trim(),
            houseRoad: houseRoad.trim(),
            fullAddress: fullAddress.trim(),
            deliveryInstructions: deliveryInstructions.trim(),
            latitude: pinLat,
            longitude: pinLng,
          }
        : undefined;

    if (addressMode === "new") {
      if (
        !newAddrPayload!.fullName ||
        !newAddrPayload!.mobile ||
        !newAddrPayload!.division ||
        !newAddrPayload!.district ||
        !newAddrPayload!.area ||
        !newAddrPayload!.houseRoad ||
        !newAddrPayload!.fullAddress
      ) {
        setErrorMessage("Please fill in all required new address fields.");
        return;
      }
      if (!hasPin) {
        setErrorMessage(
          "Please set your delivery pin on the map or use GPS to verify 5 km radius."
        );
        return;
      }
    }

    if (summary.requiresPrescription && !selectedPrescriptionId) {
      setErrorMessage(
        "Please select or upload an Auto Approved prescription before proceeding."
      );
      return;
    }

    setCalculating(true);
    try {
      const payload =
        addressMode === "saved"
          ? {
              addressId: selectedAddressId,
              ...(hasPin ? { latitude: pinLat, longitude: pinLng } : {}),
              ...(selectedPrescriptionId
                ? { prescriptionId: selectedPrescriptionId }
                : {}),
            }
          : {
              newAddress: newAddrPayload,
              ...(selectedPrescriptionId
                ? { prescriptionId: selectedPrescriptionId }
                : {}),
            };

      const res = await getCheckoutSummary(payload);
      const verified = res.data.summary;
      setSummary(verified);

      if (!verified.serviceable) {
        setErrorMessage(verified.deliveryMessage);
        return;
      }

      sessionStorage.setItem(
        "pharmalink_pending_checkout",
        JSON.stringify({
          request: payload,
          summary: verified,
        })
      );
      router.push("/checkout/payment");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Checkout validation failed."
      );
    } finally {
      setCalculating(false);
    }
  };

  if (loading) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
          <LoadingSpinner label="Preparing checkout..." />
        </div>
      </BaseLayout>
    );
  }

  if (!summary) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-12">
          <ErrorBanner
            title="Checkout Unavailable"
            message={errorMessage ?? "Your cart is empty or unavailable."}
          />
          <Link href="/cart">
            <Button variant="outline">&larr; Back to Cart</Button>
          </Link>
        </div>
      </BaseLayout>
    );
  }

  const approvedPrescriptions = prescriptions.filter(
    (p) => p.status === "auto_approved"
  );

  return (
    <BaseLayout>
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-8 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              Checkout &amp; Delivery Calculation
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Ordering from <strong>{summary.pharmacy.name}</strong>
            </p>
          </div>
          <Link href="/cart">
            <Button variant="outline" size="sm">
              &larr; Back to Cart
            </Button>
          </Link>
        </div>

        {errorMessage && (
          <ErrorBanner title="Checkout Notice" message={errorMessage} />
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column: Address, Map Pin, Prescription */}
          <div className="space-y-6 lg:col-span-7">
            {/* Delivery Address */}
            <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-slate-900">
                  1. Delivery Address
                </h2>
                <div className="flex gap-2">
                  {addresses.length > 0 && (
                    <Button
                      size="sm"
                      variant={addressMode === "saved" ? "primary" : "outline"}
                      onClick={() => setAddressMode("saved")}
                    >
                      Saved Addresses
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant={addressMode === "new" ? "primary" : "outline"}
                    onClick={() => setAddressMode("new")}
                  >
                    + New Address
                  </Button>
                </div>
              </div>

              {addressMode === "saved" && addresses.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {addresses.map((addr) => {
                    const selected = selectedAddressId === addr.id;
                    return (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => handleSelectAddress(addr)}
                        className={`rounded-xl border p-4 text-left text-xs transition-colors ${
                          selected
                            ? "border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-200"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <p className="text-sm font-bold text-slate-900">
                          {addr.fullName}
                        </p>
                        <p className="mt-0.5 font-medium text-slate-700">
                          {addr.mobile}
                        </p>
                        <p className="mt-1 text-slate-600">
                          {addr.houseRoad}, {addr.fullAddress}
                        </p>
                        <p className="text-slate-500">
                          {addr.area}, {addr.district}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Recipient Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                  <Input
                    label="Recipient Mobile"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    required
                  />
                  <Input
                    label="Division"
                    value={division}
                    onChange={(e) => setDivision(e.target.value)}
                    required
                  />
                  <Input
                    label="District"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    required
                  />
                  <Input
                    label="Area / Upazila"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    required
                  />
                  <Input
                    label="House / Road"
                    value={houseRoad}
                    onChange={(e) => setHouseRoad(e.target.value)}
                    required
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Full Address"
                      value={fullAddress}
                      onChange={(e) => setFullAddress(e.target.value)}
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Delivery Instructions (Optional)"
                      value={deliveryInstructions}
                      onChange={(e) => setDeliveryInstructions(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {/* Distance Pin Verification */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Delivery Location Pin (5 km Radius Check)
                    </p>
                    <p className="text-xs text-slate-500">
                      {hasPin
                        ? `Pinned: ${pinLat}, ${pinLng}`
                        : "Set your delivery pin to calculate exact distance & delivery charge."}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={handleUseGps}>
                      Use GPS
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowMap((p) => !p)}
                    >
                      {showMap ? "Hide Map" : "Pick on Map"}
                    </Button>
                  </div>
                </div>

                {showMap && (
                  <div className="mt-3 space-y-3">
                    <MapPinPicker
                      latitude={pinLat}
                      longitude={pinLng}
                      onChange={(lat, lng) => {
                        setPinLat(lat);
                        setPinLng(lng);
                      }}
                    />
                    <div className="flex justify-end">
                      <Button size="sm" onClick={handleApplyPin}>
                        Calculate Distance &amp; Delivery Fee
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Prescription Verification (if required) */}
            {summary.requiresPrescription && (
              <section className="space-y-4 rounded-2xl border border-amber-200 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      2. Prescription Required
                    </h2>
                    <p className="text-xs text-slate-600">
                      Select an Auto Approved prescription or upload a new one.
                    </p>
                  </div>
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleUploadRxInline(e)}
                      disabled={uploadingRx}
                      className="hidden"
                    />
                    <span className="inline-flex items-center rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700">
                      {uploadingRx
                        ? "Analyzing..."
                        : "+ Upload New Prescription"}
                    </span>
                  </label>
                </div>

                {rxMessage && !summary.prescriptionError && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                    {rxMessage}
                  </div>
                )}

                {summary.prescriptionError && (
                  <div className="space-y-2 rounded-xl border border-rose-300 bg-rose-50 p-4 text-xs text-rose-800">
                    <p className="font-bold">
                      Medicine not found in your prescription
                    </p>
                    <p>{summary.prescriptionError}</p>
                    <p className="font-semibold text-rose-900">
                      Please select another prescription below or click &ldquo;+
                      Upload New Prescription&rdquo; above.
                    </p>
                  </div>
                )}

                {approvedPrescriptions.length === 0 ? (
                  <p className="text-xs text-rose-700">
                    No approved prescription found yet. Please upload a clear
                    prescription image showing the doctor&apos;s name.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {approvedPrescriptions.map((rx) => (
                      <div
                        key={rx.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left text-xs ${
                          selectedPrescriptionId === rx.id
                            ? "border-emerald-500 bg-emerald-50/60 ring-2 ring-emerald-200"
                            : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPrescriptionId(rx.id);
                            setRxMessage(null);
                            void runSummaryCalculation({
                              mode: addressMode,
                              addrId: selectedAddressId,
                              lat: hasPin ? pinLat : undefined,
                              lng: hasPin ? pinLng : undefined,
                              rxId: rx.id,
                              newAddr:
                                addressMode === "new"
                                  ? {
                                      fullName,
                                      mobile,
                                      division,
                                      district,
                                      area,
                                      houseRoad,
                                      fullAddress,
                                      deliveryInstructions,
                                    }
                                  : undefined,
                            });
                          }}
                          className="flex flex-1 items-center gap-3 text-left"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={rx.imageUrl}
                            alt="Prescription"
                            className="h-12 w-12 rounded-lg object-cover"
                          />
                          <div>
                            <p className="font-semibold text-emerald-800">
                              {rx.statusLabel}
                            </p>
                            <p className="text-slate-600">
                              Dr: {rx.detectedDoctorName}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          title="Delete prescription"
                          onClick={async () => {
                            if (!window.confirm("Delete this prescription?")) return;
                            try {
                              await deletePrescription(rx.id);
                              setPrescriptions((prev) =>
                                prev.filter((item) => item.id !== rx.id)
                              );
                              if (selectedPrescriptionId === rx.id) {
                                setSelectedPrescriptionId("");
                                setRxMessage(null);
                              }
                            } catch {
                              setErrorMessage("Failed to delete prescription.");
                            }
                          }}
                          className="rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Right Column: Order Summary */}
          <div className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-lg font-bold text-slate-900">
                Order Summary
              </h2>

              <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                {summary.items.map((item) => (
                  <div
                    key={item.medicineId}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">
                        {item.name} ({item.strength})
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.quantity} x ৳{item.unitPrice}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900">
                      ৳{item.lineTotal}
                    </span>
                  </div>
                ))}
              </div>

              <dl className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Medicine Subtotal</dt>
                  <dd className="font-semibold">৳{summary.subtotal}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Distance</dt>
                  <dd className="font-semibold">
                    {summary.distanceKm !== null
                      ? `${summary.distanceKm} km`
                      : "Not pinned"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Delivery Charge</dt>
                  <dd className="font-semibold">
                    {summary.deliveryCharge !== null
                      ? `৳${summary.deliveryCharge}`
                      : "—"}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-100 pt-3 text-base font-extrabold text-slate-900">
                  <dt>Grand Total</dt>
                  <dd className="text-emerald-700">৳{summary.grandTotal}</dd>
                </div>
              </dl>

              <div
                className={`mt-4 rounded-xl border p-3 text-xs font-medium ${
                  summary.serviceable
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {summary.deliveryMessage}
              </div>

              <Button
                size="lg"
                isLoading={calculating}
                disabled={
                  !summary.serviceable ||
                  (summary.requiresPrescription &&
                    (!selectedPrescriptionId || !summary.prescriptionValid))
                }
                onClick={() => void handleConfirmOrder()}
                className="mt-6 w-full"
              >
                Confirm Order &amp; Proceed to Payment
              </Button>
            </div>
          </div>
        </div>
      </div>
    </BaseLayout>
  );
}
