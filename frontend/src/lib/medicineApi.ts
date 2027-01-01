/**
 * Pharmacy inventory API client module for uploading medicine images,
 * managing medicine CRUD records, quick stock/price updates, and alert feeds.
 */
import { apiRequest } from "./api";

// ---------------------------------------------------------------------------
// Medicine & Inventory Types
// ---------------------------------------------------------------------------

export interface MedicineItem {
  id: string;
  pharmacyId: string;
  name: string;
  genericName: string;
  strength: string;
  imageUrl: string;
  imagePublicId: string | null;
  price: number;
  stockQty: number;
  prescriptionRequired: boolean;
  manufacturer: string;
  expiryDate: string;
  availabilityStatus: "Available" | "Out of Stock" | "Expired";
  isLowStock: boolean;
  isExpired: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedMedicinesResponse {
  items: MedicineItem[];
  lowStockThreshold: number;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface MedicinePayload {
  name: string;
  genericName: string;
  strength: string;
  imageUrl: string;
  imagePublicId?: string;
  price: number;
  stockQty: number;
  prescriptionRequired: boolean;
  manufacturer: string;
  expiryDate: string;
}

// ---------------------------------------------------------------------------
// Medicine CRUD & Quick-Edit Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: upload medicine image file. Used in: page.tsx.
 */
export function uploadMedicineImageFile(file: File) {
  const formData = new FormData();
  formData.append("file", file);
  return apiRequest<{ url: string; publicId: string }>(
    "/pharmacy/me/medicines/upload-image",
    {
      method: "POST",
      body: formData,
    }
  );
}

/**
 * Frontend API / client helper: list my medicines. Used in: page.tsx.
 */
export function listMyMedicines(search = "", page = 1, limit = 10) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search.trim()) {
    params.set("search", search.trim());
  }
  return apiRequest<PaginatedMedicinesResponse>(
    `/pharmacy/me/medicines?${params.toString()}`,
    { method: "GET" }
  );
}

/**
 * Frontend API / client helper: create my medicine. Used in: page.tsx.
 */
export function createMyMedicine(payload: MedicinePayload) {
  return apiRequest<{ medicine: MedicineItem }>("/pharmacy/me/medicines", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Frontend API / client helper: update my medicine. Used in: page.tsx, page.tsx.
 */
export function updateMyMedicine(
  id: string,
  payload: Partial<MedicinePayload>
) {
  return apiRequest<{ medicine: MedicineItem }>(
    `/pharmacy/me/medicines/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

/**
 * Frontend API / client helper: update my medicine stock. Used in: page.tsx, page.tsx.
 */
export function updateMyMedicineStock(id: string, stockQty: number) {
  return apiRequest<{ medicine: MedicineItem }>(
    `/pharmacy/me/medicines/${id}/stock`,
    {
      method: "PATCH",
      body: JSON.stringify({ stockQty }),
    }
  );
}

/**
 * Frontend API / client helper: update my medicine price. Used in: page.tsx.
 */
export function updateMyMedicinePrice(id: string, price: number) {
  return apiRequest<{ medicine: MedicineItem }>(
    `/pharmacy/me/medicines/${id}/price`,
    {
      method: "PATCH",
      body: JSON.stringify({ price }),
    }
  );
}

/**
 * Frontend API / client helper: delete my medicine. Used in: page.tsx.
 */
export function deleteMyMedicine(id: string) {
  return apiRequest<{ id: string; deleted: boolean }>(
    `/pharmacy/me/medicines/${id}`,
    {
      method: "DELETE",
    }
  );
}

// ---------------------------------------------------------------------------
// Inventory Alerts Types & Endpoint
// ---------------------------------------------------------------------------

export interface InventoryAlertsResponse {
  lowStockThreshold: number;
  expiryAlertDays: number;
  lowStockMedicines: MedicineItem[];
  expiringSoonMedicines: MedicineItem[];
  expiredMedicines: MedicineItem[];
  counts: {
    lowStockCount: number;
    expiringSoonCount: number;
    expiredCount: number;
  };
}

/**
 * Frontend API / client helper: get my inventory alerts. Used in: page.tsx.
 */
export function getMyInventoryAlerts() {
  return apiRequest<InventoryAlertsResponse>("/pharmacy/me/medicines/alerts", {
    method: "GET",
  });
}
