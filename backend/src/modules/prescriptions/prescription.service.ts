// Business logic for uploading prescriptions to Cloudinary, running Gemini Vision analysis,
// listing customer prescription history, retrying failed analyses, and deleting records.
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { uploadBufferToCloudinary } from "../../utils/cloudinary";
import { detectDoctorNameWithGemini } from "./geminiPrescription";
import { IPrescription, PrescriptionModel } from "./prescription.model";

/**
 * Backend service: format prescription.
 */
function formatPrescription(doc: IPrescription) {
  // Serialize Mongoose fields into a clean client-facing DTO.
  return {
    id: doc._id.toString(),
    imageUrl: doc.imageUrl,
    mimeType: doc.mimeType,
    status: doc.status,
    statusLabel: doc.statusLabel,
    detectedDoctorName: doc.detectedDoctorName ?? null,
    declineReason: doc.declineReason ?? null,
    previousAttemptId: doc.previousAttemptId?.toString() ?? null,
    uploadedAt: doc.uploadedAt.toISOString(),
  };
}

/**
 * Backend service: upload and analyze prescription. Used in: prescription.controller.ts.
 */
export async function uploadAndAnalyzePrescription(
  customerId: string,
  file: Express.Multer.File,
  previousAttemptId?: string
) {
  // Link to a prior attempt only if the ID is valid and belongs to the same customer.
  let prevObjectId: mongoose.Types.ObjectId | undefined;
  if (previousAttemptId && mongoose.Types.ObjectId.isValid(previousAttemptId)) {
    const prev = await PrescriptionModel.findOne({
      _id: previousAttemptId,
      customerId,
    })
      .select("_id")
      .lean();
    if (prev) {
      prevObjectId = prev._id;
    }
  }

  // Run Cloudinary upload and Gemini doctor-name detection concurrently to minimize latency.
  const [uploaded, aiResult] = await Promise.all([
    uploadBufferToCloudinary(file.buffer, {
      folder: "pharmalink/prescriptions",
      resourceType: "image",
    }),
    detectDoctorNameWithGemini(file.buffer, file.mimetype),
  ]);

  // Store both the hosted image reference and the AI verification outcome.
  const prescription = await PrescriptionModel.create({
    customerId: new mongoose.Types.ObjectId(customerId),
    imageUrl: uploaded.url,
    imagePublicId: uploaded.publicId,
    mimeType: file.mimetype,
    status: aiResult.outcome,
    statusLabel: aiResult.statusLabel,
    detectedDoctorName: aiResult.detectedDoctorName,
    declineReason: aiResult.declineReason,
    previousAttemptId: prevObjectId,
    uploadedAt: new Date(),
  });

  return formatPrescription(prescription);
}

/**
 * Backend service: list my prescriptions. Used in: prescription.controller.ts, prescription.routes.ts, page.tsx, page.tsx.
 */
export async function listMyPrescriptions(customerId: string) {
  // Return up to 50 most recent prescriptions uploaded by this customer.
  const docs = await PrescriptionModel.find({ customerId })
    .sort({ uploadedAt: -1 })
    .limit(50);
  return docs.map(formatPrescription);
}

/**
 * Backend service: retry prescription analysis. Used in: prescription.controller.ts.
 */
export async function retryPrescriptionAnalysis(
  customerId: string,
  prescriptionId: string
) {
  if (!mongoose.Types.ObjectId.isValid(prescriptionId)) {
    throw new AppError("Invalid prescription ID.", 400);
  }

  // Ensure the prescription exists and is owned by the requesting customer.
  const doc = await PrescriptionModel.findOne({
    _id: prescriptionId,
    customerId,
  });

  if (!doc) {
    throw new AppError("Prescription not found.", 404);
  }

  // Re-fetch the stored Cloudinary image so Gemini can re-evaluate it without re-uploading.
  const imgRes = await fetch(doc.imageUrl);
  if (!imgRes.ok) {
    throw new AppError("Unable to retrieve prescription image for retry.", 502);
  }

  const arrayBuffer = await imgRes.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const aiResult = await detectDoctorNameWithGemini(buffer, doc.mimeType);

  // Update the existing document with the fresh AI verdict.
  doc.status = aiResult.outcome;
  doc.statusLabel = aiResult.statusLabel;
  doc.detectedDoctorName = aiResult.detectedDoctorName;
  doc.declineReason = aiResult.declineReason;
  await doc.save();

  return formatPrescription(doc);
}

/**
 * Backend service: delete customer's own prescription.
 */
export async function deleteMyPrescription(
  customerId: string,
  prescriptionId: string
) {
  if (!mongoose.Types.ObjectId.isValid(prescriptionId)) {
    throw new AppError("Invalid prescription ID.", 400);
  }

  // Scope deletion by both _id and customerId to prevent unauthorized removal.
  const deleted = await PrescriptionModel.findOneAndDelete({
    _id: prescriptionId,
    customerId,
  });

  if (!deleted) {
    throw new AppError("Prescription not found.", 404);
  }

  return { id: deleted._id.toString() };
}
