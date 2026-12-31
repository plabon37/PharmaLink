import mongoose, { Document, Model, Schema } from "mongoose";

export type PrescriptionStatus = "auto_approved" | "declined" | "error";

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
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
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

prescriptionSchema.index({ customerId: 1, uploadedAt: -1 });

export const PrescriptionModel: Model<IPrescription> =
  mongoose.models.Prescription ||
  mongoose.model<IPrescription>("Prescription", prescriptionSchema);
