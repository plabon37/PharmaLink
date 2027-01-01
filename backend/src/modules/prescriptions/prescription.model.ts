// Mongoose model for customer-uploaded medical prescriptions and their Gemini AI verification status.
import mongoose, { Document, Model, Schema } from "mongoose";

// Possible AI verification outcomes for an uploaded prescription image.
export type PrescriptionStatus = "auto_approved" | "declined" | "error";

// TypeScript representation of a Prescription MongoDB document.
export interface IPrescription extends Document {
  _id: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  imageUrl: string;
  imagePublicId: string;
  mimeType: string;
  status: PrescriptionStatus;
  statusLabel: string;
  detectedDoctorName?: string;
  declineReason?: string;
  previousAttemptId?: mongoose.Types.ObjectId;
  uploadedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const prescriptionSchema = new Schema<IPrescription>(
  {
    // Owner customer who uploaded this prescription.
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    // Cloudinary asset metadata for the prescription image.
    imageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    imagePublicId: {
      type: String,
      required: true,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    // AI verification verdict and human-readable status/feedback.
    status: {
      type: String,
      enum: ["auto_approved", "declined", "error"],
      required: true,
    },
    statusLabel: {
      type: String,
      required: true,
      trim: true,
    },
    detectedDoctorName: {
      type: String,
      trim: true,
    },
    declineReason: {
      type: String,
      trim: true,
    },
    // Optional link to an earlier failed/declined prescription attempt replaced by this upload.
    previousAttemptId: {
      type: Schema.Types.ObjectId,
      ref: "Prescription",
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to efficiently fetch a customer's prescriptions newest-first.
prescriptionSchema.index({ customerId: 1, uploadedAt: -1 });

// Reuse existing compiled model during hot-reload to avoid OverwriteModelError.
export const PrescriptionModel: Model<IPrescription> =
  mongoose.models.Prescription ||
  mongoose.model<IPrescription>("Prescription", prescriptionSchema);
