"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangePasswordCard } from "@/components/auth/ChangePasswordCard";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, LoadingSpinner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { logoutUser } from "@/lib/authApi";
import {
  PharmacyProfile,
  getMyPharmacy,
  updateMyPharmacyLocation,
  updateMyPharmacyLogo,
  updateMyPharmacyOpenStatus,
  updateMyPharmacyProfile,
  updateMyPharmacySchedule,
} from "@/lib/pharmacyApi";

const MapPinPicker = dynamic(
  () =>
    import("@/components/pharmacy/MapPinPicker").then(
      (mod) => mod.MapPinPicker
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-80 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500">
        Loading OpenStreetMap...
      </div>
    ),
  }
);

const WEEKDAYS = [
  { value: "", label: "No Weekly Off Day (Open 7 Days)" },
  { value: "Sunday", label: "Sunday" },
  { value: "Monday", label: "Monday" },
  { value: "Tuesday", label: "Tuesday" },
  { value: "Wednesday", label: "Wednesday" },
  { value: "Thursday", label: "Thursday" },
  { value: "Friday", label: "Friday" },
  { value: "Saturday", label: "Saturday" },
];

// Default coordinates (Dhaka) if pharmacy hasn't pinned location yet
const DEFAULT_LAT = 23.8103;
const DEFAULT_LNG = 90.4125;

/**
 * Next.js page component: pharmacy profile page.
 */
export default function PharmacyProfilePage() {
  const router = useRouter();
  const [pharmacy, setPharmacy] = useState<PharmacyProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Profile form
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Map location
  const [latitude, setLatitude] = useState(DEFAULT_LAT);
  const [longitude, setLongitude] = useState(DEFAULT_LNG);
  const [savingLocation, setSavingLocation] = useState(false);

  // Schedule
  const [openingTime, setOpeningTime] = useState("09:00");
  const [closingTime, setClosingTime] = useState("22:00");
  const [weeklyOffDay, setWeeklyOffDay] = useState("");
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);

  const syncFromPharmacy = (p: PharmacyProfile) => {
    setPharmacy(p);
    setName(p.name);
    setOwnerName(p.ownerName);
    setPhone(p.phone);
    setAddress(p.address);
    setDescription(p.description ?? "");
    setOpeningTime(p.openingTime || "09:00");
    setClosingTime(p.closingTime || "22:00");
    setWeeklyOffDay(p.weeklyOffDay ?? "");
    if (p.location?.coordinates?.length === 2) {
      setLongitude(p.location.coordinates[0]);
      setLatitude(p.location.coordinates[1]);
    }
  };

  useEffect(() => {
    let active = true;

    getMyPharmacy()
      .then((res) => {
        if (!active) return;
        syncFromPharmacy(res.data.pharmacy);
      })
      .catch(() => {
        if (!active) return;
        router.replace("/pharmacy/login");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [router]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSavingProfile(true);
    try {
      const res = await updateMyPharmacyProfile({
        name: name.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        address: address.trim(),
        description: description.trim(),
      });
      syncFromPharmacy(res.data.pharmacy);
      setSuccessMessage("Store profile updated successfully.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update profile."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setUploadingLogo(true);
    try {
      const res = await updateMyPharmacyLogo(file);
      syncFromPharmacy(res.data.pharmacy);
      setSuccessMessage("Pharmacy logo updated successfully.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to upload logo."
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setErrorMessage("Geolocation is not supported by your browser.");
      return;
    }
    setErrorMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
      },
      () => {
        setErrorMessage(
          "Could not get browser location. Click on the map to set your pin manually."
        );
      }
    );
  };

  const handleSaveLocation = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setSavingLocation(true);
    try {
      const res = await updateMyPharmacyLocation({
        latitude,
        longitude,
        address: address.trim() || undefined,
      });
      syncFromPharmacy(res.data.pharmacy);
      setSuccessMessage(
        "Map coordinates saved! Customers within 5 km can discover your pharmacy."
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to save map location."
      );
    } finally {
      setSavingLocation(false);
    }
  };

  const handleScheduleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSavingSchedule(true);
    try {
      const res = await updateMyPharmacySchedule({
        openingTime,
        closingTime,
        weeklyOffDay,
      });
      syncFromPharmacy(res.data.pharmacy);
      setSuccessMessage("Opening schedule updated successfully.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update schedule."
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleToggleManualStatus = async () => {
    if (!pharmacy) return;
    setErrorMessage(null);
    setSuccessMessage(null);
    setTogglingStatus(true);
    try {
      const res = await updateMyPharmacyOpenStatus(!pharmacy.isManuallyClosed);
      syncFromPharmacy(res.data.pharmacy);
      setSuccessMessage(
        res.data.pharmacy.isManuallyClosed
          ? "Store marked as Temporarily Closed."
          : "Store reopened according to schedule."
      );
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update store status."
      );
    } finally {
      setTogglingStatus(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    router.replace("/pharmacy/login");
  };

  if (loading || !pharmacy) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <LoadingSpinner label="Loading Pharmacy Settings..." />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full flex-col bg-transparent text-slate-900">
      <header className="sticky top-0 z-30 border-b border-white/60 bg-white/75 shadow-xs backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-4 py-3.5 sm:px-6 lg:px-10">
          <div className="flex items-center gap-4">
            <Link
              href="/pharmacy/dashboard"
              className="flex items-center gap-2.5"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pharmacy.logoUrl}
                alt={pharmacy.name}
                className="h-9 w-9 rounded-xl border border-slate-200 object-cover"
              />
              <span className="text-base font-bold text-slate-900">
                {pharmacy.name}
              </span>
            </Link>

            <nav className="hidden items-center gap-4 text-sm font-medium sm:flex">
              <Link
                href="/pharmacy/dashboard"
                className="text-slate-600 hover:text-emerald-700"
              >
                Overview
              </Link>
              <Link
                href="/pharmacy/orders"
                className="text-slate-600 hover:text-emerald-700"
              >
                Orders
              </Link>
              <Link
                href="/pharmacy/profile"
                className="font-semibold text-emerald-700"
              >
                Profile, Map &amp; Schedule
              </Link>
              <Link
                href="/pharmacy/delivery"
                className="text-slate-600 hover:text-emerald-700"
              >
                Delivery Settings
              </Link>
              <Link
                href="/pharmacy/medicines"
                className="text-slate-600 hover:text-emerald-700"
              >
                Medicines
              </Link>
              <Link
                href="/pharmacy/alerts"
                className="text-slate-600 hover:text-emerald-700"
              >
                Alerts
              </Link>
            </nav>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleLogout()}
          >
            Logout
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Profile, Map Location &amp; Schedule
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your store details, OpenStreetMap pin for 5 km discovery,
              and opening hours.
            </p>
          </div>

          <Link href="/pharmacy/dashboard">
            <Button variant="outline" size="sm">
              &larr; Back to Overview
            </Button>
          </Link>
        </div>

        {errorMessage && (
          <ErrorBanner title="Update Error" message={errorMessage} />
        )}
        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
            {successMessage}
          </div>
        )}

        {/* Operational Status Card */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-semibold text-slate-900">
                Current Store Status:
              </h2>
              <span
                className={`rounded-full px-3 py-0.5 text-xs font-bold uppercase ${
                  pharmacy.operationalStatus.isOpen
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-rose-100 text-rose-800"
                }`}
              >
                {pharmacy.operationalStatus.label}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {pharmacy.operationalStatus.reason}. Closed stores remain viewable
              to customers, but new orders are disabled.
            </p>
          </div>

          <Button
            variant={pharmacy.isManuallyClosed ? "primary" : "danger"}
            isLoading={togglingStatus}
            onClick={() => void handleToggleManualStatus()}
          >
            {pharmacy.isManuallyClosed
              ? "Reopen Store"
              : "Temporarily Close Store"}
          </Button>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Store Profile & Logo */}
          <form
            onSubmit={handleProfileSave}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6"
          >
            <h2 className="text-lg font-semibold text-slate-900">
              Store Profile &amp; Logo
            </h2>

            <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={pharmacy.logoUrl}
                alt={pharmacy.name}
                className="h-16 w-16 rounded-xl border border-slate-200 object-cover"
              />
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Update Pharmacy Logo
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleLogoUpload(e)}
                  disabled={uploadingLogo}
                  className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:px-3 py-1.5 file:text-xs file:font-semibold file:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Pharmacy Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label="Owner Name"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                required
              />
            </div>

            <Input
              label="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />

            <Input
              label="Full Address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
            />

            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-700">
                Store Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write a brief description about your pharmacy..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
            </div>

            <Button type="submit" isLoading={savingProfile}>
              Save Profile Changes
            </Button>
          </form>

          {/* Map & Schedule */}
          <div className="space-y-6 lg:col-span-6">
            {/* OpenStreetMap Pin Picker */}
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Store Map Location (OpenStreetMap)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click on the map or drag the green pin to set your exact
                    pharmacy coordinates.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleUseCurrentLocation}
                >
                  Use My Location
                </Button>
              </div>

              <MapPinPicker
                latitude={latitude}
                longitude={longitude}
                onChange={(lat, lng) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="font-mono text-xs text-slate-600">
                  Lat: <strong>{latitude}</strong> &bull; Lng:{" "}
                  <strong>{longitude}</strong>
                  {!pharmacy.location && (
                    <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-sans font-semibold text-amber-800">
                      Not saved yet
                    </span>
                  )}
                </div>

                <Button
                  size="sm"
                  isLoading={savingLocation}
                  onClick={() => void handleSaveLocation()}
                >
                  Save Map Coordinates
                </Button>
              </div>
            </div>

            {/* Opening Hours & Weekly Off */}
            <form
              onSubmit={handleScheduleSave}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <h2 className="text-lg font-semibold text-slate-900">
                Opening Hours &amp; Weekly Off Day
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Opening Time"
                  type="time"
                  value={openingTime}
                  onChange={(e) => setOpeningTime(e.target.value)}
                  required
                />
                <Input
                  label="Closing Time"
                  type="time"
                  value={closingTime}
                  onChange={(e) => setClosingTime(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Weekly Off Day
                </label>
                <select
                  value={weeklyOffDay}
                  onChange={(e) => setWeeklyOffDay(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                >
                  {WEEKDAYS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <Button type="submit" isLoading={savingSchedule}>
                Save Schedule
              </Button>
            </form>
          </div>
        </div>

        <ChangePasswordCard />
      </main>
    </div>
  );
}
