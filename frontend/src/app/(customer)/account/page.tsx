"use client";

// Customer account page: displays account metrics, profile editing, saved delivery address book
// with optional OpenStreetMap pin coordinates, and password management.
import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { ChangePasswordCard } from "@/components/auth/ChangePasswordCard";
import { CustomerPortalNav } from "@/components/customer/CustomerPortalNav";
import { Button } from "@/components/ui/Button";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
} from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { logoutUser } from "@/lib/authApi";
import { listMyOrders } from "@/lib/orderApi";
import { listMyPrescriptions } from "@/lib/prescriptionApi";
import {
  CustomerAddress,
  CustomerProfile,
  createCustomerAddress,
  deleteCustomerAddress,
  getCustomerProfile,
  listCustomerAddresses,
  setDefaultCustomerAddress,
  updateCustomerAddress,
  updateCustomerProfile,
} from "@/lib/customerApi";

// Client-only map picker for pinning delivery coordinates
const MapPinPicker = dynamic(
  () =>
    import("@/components/pharmacy/MapPinPicker").then(
      (mod) => mod.MapPinPicker
    ),
  { ssr: false }
);

/**
 * Next.js page component: customer account page.
 */
export default function CustomerAccountPage() {
  const router = useRouter();
  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [orderCount, setOrderCount] = useState(0);
  const [approvedRxCount, setApprovedRxCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Profile Edit
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Address Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<CustomerAddress | null>(
    null
  );
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [division, setDivision] = useState("");
  const [district, setDistrict] = useState("");
  const [area, setArea] = useState("");
  const [houseRoad, setHouseRoad] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [isDefault, setIsDefault] = useState(false);
  const [pinCoords, setPinCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  // Delete Confirmation
  const [deleteTarget, setDeleteTarget] = useState<CustomerAddress | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  // Refresh customer profile and saved addresses after mutations
  const reloadData = useCallback(async () => {
    const [profRes, addrRes] = await Promise.all([
      getCustomerProfile(),
      listCustomerAddresses(),
    ]);
    setCustomer(profRes.data.user);
    setProfileName(profRes.data.user.name);
    setProfileEmail(profRes.data.user.email);
    setAddresses(addrRes.data.addresses);
  }, []);

  // Load profile, addresses, order count, and approved prescription count; redirect guests to login
  useEffect(() => {
    let active = true;

    Promise.all([
      getCustomerProfile(),
      listCustomerAddresses(),
      listMyOrders().catch(() => null),
      listMyPrescriptions().catch(() => null),
    ])
      .then(([profRes, addrRes, ordersRes, rxRes]) => {
        if (!active) return;
        setCustomer(profRes.data.user);
        setProfileName(profRes.data.user.name);
        setProfileEmail(profRes.data.user.email);
        setAddresses(addrRes.data.addresses);
        if (ordersRes?.data?.orders) {
          setOrderCount(ordersRes.data.orders.length);
        }
        if (rxRes?.data?.prescriptions) {
          setApprovedRxCount(
            rxRes.data.prescriptions.filter((p) => p.status === "auto_approved")
              .length
          );
        }
      })
      .catch(() => {
        if (!active) return;
        router.replace("/login");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  // Save updated customer name and email
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSavingProfile(true);
    try {
      const res = await updateCustomerProfile({
        name: profileName.trim(),
        email: profileEmail.trim(),
      });
      setCustomer(res.data.user);
      setSuccessMessage("Profile updated successfully.");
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

  // Open address modal pre-filled with customer contact defaults for a new entry
  const openAddAddress = () => {
    setEditingAddress(null);
    setFullName(customer?.name ?? "");
    setMobile(customer?.mobile ?? "");
    setDivision("");
    setDistrict("");
    setArea("");
    setHouseRoad("");
    setFullAddress("");
    setDeliveryInstructions("");
    setIsDefault(addresses.length === 0);
    setPinCoords(null);
    setShowMap(false);
    setModalOpen(true);
  };

  // Open address modal populated with existing address fields for editing
  const openEditAddress = (addr: CustomerAddress) => {
    setEditingAddress(addr);
    setFullName(addr.fullName);
    setMobile(addr.mobile);
    setDivision(addr.division);
    setDistrict(addr.district);
    setArea(addr.area);
    setHouseRoad(addr.houseRoad);
    setFullAddress(addr.fullAddress);
    setDeliveryInstructions(addr.deliveryInstructions);
    setIsDefault(addr.isDefault);
    if (addr.latitude !== null && addr.longitude !== null) {
      setPinCoords({ lat: addr.latitude, lng: addr.longitude });
    } else {
      setPinCoords(null);
    }
    setShowMap(false);
    setModalOpen(true);
  };

  // Capture browser GPS coordinates and reveal map pin preview
  const handleUseBrowserGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setPinCoords({
        lat: Number(pos.coords.latitude.toFixed(6)),
        lng: Number(pos.coords.longitude.toFixed(6)),
      });
      setShowMap(true);
    });
  };

  // Create or update address record and refresh list
  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setSavingAddress(true);

    const payload = {
      fullName: fullName.trim(),
      mobile: mobile.trim(),
      division: division.trim(),
      district: district.trim(),
      area: area.trim(),
      houseRoad: houseRoad.trim(),
      fullAddress: fullAddress.trim(),
      deliveryInstructions: deliveryInstructions.trim(),
      isDefault,
      ...(pinCoords
        ? { latitude: pinCoords.lat, longitude: pinCoords.lng }
        : {}),
    };

    try {
      if (editingAddress) {
        await updateCustomerAddress(editingAddress.id, payload);
        setSuccessMessage("Address updated successfully.");
      } else {
        await createCustomerAddress(payload);
        setSuccessMessage("Address added successfully.");
      }
      setModalOpen(false);
      await reloadData();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to save address."
      );
    } finally {
      setSavingAddress(false);
    }
  };

  // Mark an address as the default checkout delivery location
  const handleSetDefault = async (addrId: string) => {
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await setDefaultCustomerAddress(addrId);
      await reloadData();
      setSuccessMessage("Default delivery address updated.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to set default address."
      );
    }
  };

  // Permanently delete the selected address after confirmation
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await deleteCustomerAddress(deleteTarget.id);
      setDeleteTarget(null);
      await reloadData();
      setSuccessMessage("Address deleted.");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to delete address."
      );
    } finally {
      setDeleting(false);
    }
  };

  // Sign out and return to login page
  const handleLogout = async () => {
    await logoutUser();
    router.replace("/login");
    router.refresh();
  };

  if (loading || !customer) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12">
          <LoadingSpinner label="Loading your account..." />
        </div>
      </BaseLayout>
    );
  }

  return (
    <BaseLayout>
      <div className="mx-auto w-full max-w-[1440px] space-y-8 px-4 py-8 sm:px-6 lg:px-10">
        <CustomerPortalNav
          customerName={customer.name}
          customerMobile={customer.mobile}
        />

        {/* Quick Overview Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Link
            href="/orders"
            className="group flex items-center justify-between rounded-2xl border border-slate-200 border-l-4 border-l-emerald-500 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Total Orders
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                {orderCount}
              </p>
              <p className="mt-0.5 text-xs text-emerald-700 group-hover:underline">
                View Order History &rarr;
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" />
              </svg>
            </span>
          </Link>

          <Link
            href="/prescriptions"
            className="group flex items-center justify-between rounded-2xl border border-slate-200 border-l-4 border-l-sky-500 bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                AI-Verified Rx
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                {approvedRxCount}
              </p>
              <p className="mt-0.5 text-xs text-sky-700 group-hover:underline">
                Manage Prescriptions &rarr;
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z" />
              </svg>
            </span>
          </Link>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 border-l-4 border-l-indigo-500 bg-white p-5 shadow-xs">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Saved Addresses
              </p>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                {addresses.length}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">
                5 km Delivery Locations
              </p>
            </div>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
              </svg>
            </span>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
              My Account &amp; Address Book
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your profile details and saved 5 km delivery addresses.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="danger"
              size="sm"
              onClick={() => void handleLogout()}
            >
              Logout
            </Button>
          </div>
        </div>

        {errorMessage && <ErrorBanner title="Error" message={errorMessage} />}
        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
            {successMessage}
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Profile Card */}
          <form
            onSubmit={handleSaveProfile}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-4 lg:self-start"
          >
            <h2 className="text-lg font-bold text-slate-900">
              Profile Details
            </h2>
            <Input
              label="Full Name"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              required
            />
            <Input
              label="Email Address"
              type="email"
              value={profileEmail}
              onChange={(e) => setProfileEmail(e.target.value)}
              required
            />
            <Input
              label="Mobile Number (Login ID)"
              value={customer.mobile ?? ""}
              disabled
            />
            <Button type="submit" isLoading={savingProfile} className="w-full">
              Save Profile
            </Button>
          </form>

          {/* Saved Addresses */}
          <div className="space-y-5 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Saved Delivery Addresses ({addresses.length})
              </h2>
              <Button size="sm" onClick={openAddAddress}>
                + Add Address
              </Button>
            </div>

            {addresses.length === 0 ? (
              <EmptyState
                title="No Saved Addresses Yet"
                description="Add a delivery address for faster checkout."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`flex flex-col justify-between rounded-2xl border p-5 shadow-xs ${
                      addr.isDefault
                        ? "border-emerald-300 bg-emerald-50/30"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900">
                          {addr.fullName}
                        </p>
                        {addr.isDefault && (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                            Default
                          </span>
                        )}
                      </div>
                      <p className="font-medium text-slate-800">
                        {addr.mobile}
                      </p>
                      <p>
                        {addr.houseRoad}, {addr.fullAddress}
                      </p>
                      <p>
                        {addr.area}, {addr.district}, {addr.division}
                      </p>
                      {addr.deliveryInstructions && (
                        <p className="italic text-slate-500">
                          Note: {addr.deliveryInstructions}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                      {!addr.isDefault && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void handleSetDefault(addr.id)}
                        >
                          Set Default
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditAddress(addr)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteTarget(addr)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit Address Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingAddress ? "Edit Address" : "Add New Delivery Address"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveAddress} className="mt-5 space-y-4">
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
                  placeholder="e.g. Dhaka"
                  value={division}
                  onChange={(e) => setDivision(e.target.value)}
                  required
                />
                <Input
                  label="District"
                  placeholder="e.g. Dhaka"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  required
                />
                <Input
                  label="Area / Upazila"
                  placeholder="e.g. Uttara"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  required
                />
                <Input
                  label="House / Road"
                  placeholder="e.g. House 10, Road 12"
                  value={houseRoad}
                  onChange={(e) => setHouseRoad(e.target.value)}
                  required
                />
              </div>

              <Input
                label="Full Address"
                placeholder="Sector, Block, Landmark"
                value={fullAddress}
                onChange={(e) => setFullAddress(e.target.value)}
                required
              />

              <Input
                label="Delivery Instructions (Optional)"
                placeholder="e.g. Call before arriving at the gate"
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
              />

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Delivery Map Pin (Recommended for 5 km check)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {pinCoords
                        ? `Pinned: ${pinCoords.lat}, ${pinCoords.lng}`
                        : "Optional: pin exact coordinates on OpenStreetMap."}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleUseBrowserGps}
                    >
                      Use GPS
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (!pinCoords) {
                          setPinCoords({ lat: 23.8103, lng: 90.4125 });
                        }
                        setShowMap((prev) => !prev);
                      }}
                    >
                      {showMap ? "Hide Map" : "Pick on Map"}
                    </Button>
                  </div>
                </div>

                {showMap && pinCoords && (
                  <div className="mt-3">
                    <MapPinPicker
                      latitude={pinCoords.lat}
                      longitude={pinCoords.lng}
                      onChange={(lat, lng) => setPinCoords({ lat, lng })}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="addr-default"
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                <label
                  htmlFor="addr-default"
                  className="text-sm font-medium text-slate-700"
                >
                  Set as default delivery address
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" isLoading={savingAddress}>
                  {editingAddress ? "Update Address" : "Save Address"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-[1440px] px-4 pb-10 sm:px-6 lg:px-10">
        <ChangePasswordCard />
      </div>

      {/* Delete Address Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              Delete Address?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to delete the address for{" "}
              <strong>{deleteTarget.fullName}</strong>?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={deleting}
                onClick={() => void handleConfirmDelete()}
              >
                Confirm Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </BaseLayout>
  );
}
