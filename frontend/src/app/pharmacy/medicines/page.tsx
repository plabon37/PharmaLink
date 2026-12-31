"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  SkeletonCard,
} from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { logoutUser } from "@/lib/authApi";
import {
  MedicineItem,
  createMyMedicine,
  deleteMyMedicine,
  listMyMedicines,
  updateMyMedicine,
  updateMyMedicinePrice,
  updateMyMedicineStock,
  uploadMedicineImageFile,
} from "@/lib/medicineApi";
import { PharmacyProfile, getMyPharmacy } from "@/lib/pharmacyApi";

/**
 * Next.js page component: pharmacy medicines page.
 */
export default function PharmacyMedicinesPage() {
  const router = useRouter();
  const [pharmacy, setPharmacy] = useState<PharmacyProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<MedicineItem | null>(null);
  const [name, setName] = useState("");
  const [genericName, setGenericName] = useState("");
  const [strength, setStrength] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [price, setPrice] = useState("");
  const [stockQty, setStockQty] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [prescriptionRequired, setPrescriptionRequired] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [imagePublicId, setImagePublicId] = useState<string | undefined>();
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingMed, setSavingMed] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete Confirmation Modal
  const [deleteTarget, setDeleteTarget] = useState<MedicineItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let active = true;
    getMyPharmacy()
      .then((res) => {
        if (!active) return;
        setPharmacy(res.data.pharmacy);
      })
      .catch(() => {
        if (!active) return;
        router.replace("/pharmacy/login");
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  const reloadMedicines = useCallback(
    async (query: string, targetPage: number) => {
      setListLoading(true);
      setErrorMessage(null);
      try {
        const res = await listMyMedicines(query, targetPage, 10);
        setMedicines(res.data.items);
        setTotalPages(res.data.pagination.totalPages);
      } catch (err) {
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Failed to load medicines."
        );
      } finally {
        setListLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!pharmacy) return;
    let active = true;

    listMyMedicines(debouncedSearch, page, 10)
      .then((res) => {
        if (!active) return;
        setMedicines(res.data.items);
        setTotalPages(res.data.pagination.totalPages);
        setErrorMessage(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Failed to load medicines."
        );
      })
      .finally(() => {
        if (active) setListLoading(false);
      });

    return () => {
      active = false;
    };
  }, [pharmacy, debouncedSearch, page]);

  const openAddModal = () => {
    setEditingMed(null);
    setName("");
    setGenericName("");
    setStrength("");
    setManufacturer("");
    setPrice("");
    setStockQty("");
    setExpiryDate("");
    setPrescriptionRequired(false);
    setImageUrl("");
    setImagePublicId(undefined);
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (med: MedicineItem) => {
    setEditingMed(med);
    setName(med.name);
    setGenericName(med.genericName);
    setStrength(med.strength);
    setManufacturer(med.manufacturer);
    setPrice(String(med.price));
    setStockQty(String(med.stockQty));
    setExpiryDate(med.expiryDate.slice(0, 10));
    setPrescriptionRequired(med.prescriptionRequired);
    setImageUrl(med.imageUrl);
    setImagePublicId(med.imagePublicId ?? undefined);
    setModalError(null);
    setModalOpen(true);
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setModalError(null);
    setUploadingImage(true);
    try {
      const res = await uploadMedicineImageFile(file);
      setImageUrl(res.data.url);
      setImagePublicId(res.data.publicId);
    } catch (err) {
      setModalError(
        err instanceof ApiClientError
          ? err.message
          : "Failed to upload medicine image."
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!imageUrl) {
      setModalError("Please upload a medicine image.");
      return;
    }

    const parsedPrice = Number(price);
    const parsedStock = Number(stockQty);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setModalError("Please enter a valid price.");
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setModalError("Stock quantity must be a non-negative whole number.");
      return;
    }

    setSavingMed(true);
    setSuccessMessage(null);

    try {
      if (editingMed) {
        await updateMyMedicine(editingMed.id, {
          name: name.trim(),
          genericName: genericName.trim(),
          strength: strength.trim(),
          manufacturer: manufacturer.trim(),
          price: parsedPrice,
          stockQty: parsedStock,
          expiryDate,
          prescriptionRequired,
          imageUrl,
          imagePublicId,
        });
        setSuccessMessage(`Updated "${name.trim()}".`);
      } else {
        await createMyMedicine({
          name: name.trim(),
          genericName: genericName.trim(),
          strength: strength.trim(),
          manufacturer: manufacturer.trim(),
          price: parsedPrice,
          stockQty: parsedStock,
          expiryDate,
          prescriptionRequired,
          imageUrl,
          imagePublicId,
        });
        setSuccessMessage(`Added "${name.trim()}" to your catalogue.`);
      }
      setModalOpen(false);
      await reloadMedicines(debouncedSearch, page);
    } catch (err) {
      setModalError(
        err instanceof ApiClientError ? err.message : "Failed to save medicine."
      );
    } finally {
      setSavingMed(false);
    }
  };

  const handleQuickStockAdjust = async (med: MedicineItem, delta: number) => {
    const nextStock = Math.max(0, med.stockQty + delta);
    setErrorMessage(null);
    try {
      await updateMyMedicineStock(med.id, nextStock);
      await reloadMedicines(debouncedSearch, page);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Stock update failed."
      );
    }
  };

  const handleQuickPricePrompt = async (med: MedicineItem) => {
    const raw = window.prompt(
      `Enter new price (৳) for ${med.name}:`,
      String(med.price)
    );
    if (raw === null) return;
    const nextPrice = Number(raw);
    if (Number.isNaN(nextPrice) || nextPrice < 0) {
      setErrorMessage("Please enter a valid non-negative price.");
      return;
    }
    setErrorMessage(null);
    try {
      await updateMyMedicinePrice(med.id, nextPrice);
      setSuccessMessage(`Updated price of "${med.name}" to ৳${nextPrice}.`);
      await reloadMedicines(debouncedSearch, page);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Price update failed."
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await deleteMyMedicine(deleteTarget.id);
      setSuccessMessage(
        `Removed "${deleteTarget.name}" from customer catalogue (order history preserved).`
      );
      setDeleteTarget(null);
      await reloadMedicines(debouncedSearch, page);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to delete."
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    await logoutUser();
    router.replace("/pharmacy/login");
  };

  if (authLoading || !pharmacy) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-transparent">
        <LoadingSpinner label="Loading Medicine Inventory..." />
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

            <nav className="hidden items-center gap-5 text-sm font-medium sm:flex">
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
                className="text-slate-600 hover:text-emerald-700"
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
                className="font-semibold text-emerald-700"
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
              Medicine Catalogue &amp; Inventory
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Add, edit, search, and manage stock and pricing for your pharmacy.
            </p>
          </div>

          <Button size="md" onClick={openAddModal}>
            + Add Medicine
          </Button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:max-w-md">
            <Input
              placeholder="Search by medicine name, generic name, or manufacturer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Link href="/pharmacy/dashboard">
            <Button variant="outline" size="sm">
              &larr; Back to Overview
            </Button>
          </Link>
        </div>

        {errorMessage && (
          <ErrorBanner
            title="Error"
            message={errorMessage}
            onRetry={() => void reloadMedicines(debouncedSearch, page)}
          />
        )}
        {successMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
            {successMessage}
          </div>
        )}

        {listLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : medicines.length === 0 ? (
          <EmptyState
            title="No Medicines Found"
            description="Click '+ Add Medicine' to add medicines to your pharmacy catalogue."
          />
        ) : (
          <>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                    <tr>
                      <th className="px-5 py-3.5">Medicine</th>
                      <th className="px-5 py-3.5">Manufacturer &amp; Rx</th>
                      <th className="px-5 py-3.5">Price</th>
                      <th className="px-5 py-3.5">Stock</th>
                      <th className="px-5 py-3.5">Expiry &amp; Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {medicines.map((med) => (
                      <tr key={med.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={med.imageUrl}
                              alt={med.name}
                              className="h-12 w-12 rounded-lg border border-slate-200 object-cover"
                            />
                            <div>
                              <p className="font-bold text-slate-900">
                                {med.name}{" "}
                                <span className="font-medium text-slate-500">
                                  ({med.strength})
                                </span>
                              </p>
                              <p className="text-xs text-slate-500">
                                {med.genericName}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-xs">
                          <p className="font-medium text-slate-800">
                            {med.manufacturer}
                          </p>
                          <span
                            className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              med.prescriptionRequired
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {med.prescriptionRequired
                              ? "Rx Required"
                              : "No Rx Required"}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">
                              ৳{med.price}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleQuickPricePrompt(med)}
                              className="text-xs font-semibold text-emerald-700 hover:underline"
                            >
                              Edit
                            </button>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuickStockAdjust(med, -1)
                              }
                              className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 text-xs font-bold hover:bg-slate-100"
                            >
                              -
                            </button>
                            <span className="min-w-[28px] text-center font-semibold">
                              {med.stockQty}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleQuickStockAdjust(med, 1)
                              }
                              className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 text-xs font-bold hover:bg-slate-100"
                            >
                              +
                            </button>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-xs">
                          <p className="text-slate-600">
                            Exp:{" "}
                            {new Date(med.expiryDate).toLocaleDateString()}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                med.availabilityStatus === "Available"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-rose-100 text-rose-800"
                              }`}
                            >
                              {med.availabilityStatus}
                            </span>
                            {med.isLowStock && (
                              <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                Low Stock
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditModal(med)}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => setDeleteTarget(med)}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="text-xs font-medium text-slate-600">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Add / Edit Medicine Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingMed ? "Edit Medicine" : "Add New Medicine"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="mt-5 space-y-4">
              {modalError && (
                <ErrorBanner title="Validation Error" message={modalError} />
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input
                  label="Medicine Name"
                  placeholder="e.g. Napa Extra"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <Input
                  label="Generic Name"
                  placeholder="e.g. Paracetamol + Caffeine"
                  value={genericName}
                  onChange={(e) => setGenericName(e.target.value)}
                  required
                />
                <Input
                  label="Strength"
                  placeholder="e.g. 500mg"
                  value={strength}
                  onChange={(e) => setStrength(e.target.value)}
                  required
                />
                <Input
                  label="Manufacturer Name"
                  placeholder="e.g. Beximco Pharma"
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                  required
                />
                <Input
                  label="Price (৳ BDT)"
                  type="number"
                  min={0}
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
                <Input
                  label="Stock Quantity"
                  type="number"
                  min={0}
                  step={1}
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  required
                />
                <Input
                  label="Expiry Date"
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  required
                />

                <div className="flex items-center gap-2.5 pt-6">
                  <input
                    id="rx-required"
                    type="checkbox"
                    checked={prescriptionRequired}
                    onChange={(e) => setPrescriptionRequired(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <label
                    htmlFor="rx-required"
                    className="text-sm font-medium text-slate-700"
                  >
                    Prescription Required
                  </label>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <label className="block text-sm font-medium text-slate-800">
                  Medicine Image (Cloudinary)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleImageChange(e)}
                  disabled={uploadingImage}
                  className="mt-2 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:px-3 py-1.5 file:text-xs file:font-semibold file:text-white"
                />
                {uploadingImage && (
                  <p className="mt-2 text-xs font-medium text-emerald-700">
                    Uploading image...
                  </p>
                )}
                {imageUrl && (
                  <div className="mt-3 flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageUrl}
                      alt="Medicine preview"
                      className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
                    />
                    <span className="text-xs font-semibold text-emerald-700">
                      Image ready
                    </span>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <Button
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  isLoading={savingMed}
                  disabled={uploadingImage}
                >
                  {editingMed ? "Update Medicine" : "Add Medicine"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">
              Delete Medicine?
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Are you sure you want to remove{" "}
              <strong>{deleteTarget.name}</strong> from your customer catalogue?
              Historical order snapshots will remain preserved.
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
    </div>
  );
}
