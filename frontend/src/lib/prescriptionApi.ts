/**
 * Prescription API client module for uploading medical prescriptions for AI
 * verification, listing customer prescriptions, retrying failed checks, and deleting records.
 */
import { apiRequest } from "./api";

// ---------------------------------------------------------------------------
// Prescription Types
// ---------------------------------------------------------------------------

export interface PrescriptionRecord {
  id: string;
  imageUrl: string;
  mimeType: string;
  status: "auto_approved" | "declined" | "error";
  statusLabel: string;
  detectedDoctorName: string | null;
  declineReason: string | null;
  previousAttemptId: string | null;
  uploadedAt: string;
}

// ---------------------------------------------------------------------------
// Prescription Upload & Management Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: upload prescription file. Used in: page.tsx, page.tsx.
 */
export function uploadPrescriptionFile(
  file: File,
  previousAttemptId?: string
) {
  const formData = new FormData();
  formData.append("file", file);
  if (previousAttemptId) {
    formData.append("previousAttemptId", previousAttemptId);
  }
  return apiRequest<{ prescription: PrescriptionRecord }>("/prescriptions", {
    method: "POST",
    body: formData,
  });
}

/**
 * Frontend API / client helper: list my prescriptions. Used in: prescription.controller.ts, prescription.routes.ts, prescription.service.ts, page.tsx.
 */
export function listMyPrescriptions() {
  return apiRequest<{ prescriptions: PrescriptionRecord[] }>(
    "/prescriptions/me",
    { method: "GET" }
  );
}

/**
 * Frontend API / client helper: retry prescription. Used in: prescription.controller.ts, prescription.routes.ts, prescription.service.ts, page.tsx.
 */
export function retryPrescription(id: string) {
  return apiRequest<{ prescription: PrescriptionRecord }>(
    `/prescriptions/${id}/retry`,
    { method: "POST" }
  );
}

/**
 * Deletes an uploaded prescription record owned by the current customer.
 */
export function deletePrescription(id: string) {
  return apiRequest<{ id: string }>(`/prescriptions/${id}`, {
    method: "DELETE",
  });
}
