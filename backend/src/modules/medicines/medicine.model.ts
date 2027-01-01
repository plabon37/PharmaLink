/**
 * Mongoose model and schema for pharmacy medicine inventory items.
 * Supports soft deletion, stock/price tracking, and expiry-based alerting.
 */
import mongoose, { Document, Model, Schema } from "mongoose";

// TypeScript representation of a persisted Medicine document
export interface IMedicine extends Document {
  _id: mongoose.Types.ObjectId;
  pharmacyId: mongoose.Types.ObjectId;
  name: string;
  genericName: string;
  strength: string;
  imageUrl: string;
  imagePublicId?: string;
  price: number;
  stockQty: number;
  prescriptionRequired: boolean;
  manufacturer: string;
  expiryDate: Date;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Core medicine schema linked to an owning Pharmacy record
const medicineSchema = new Schema<IMedicine>(
  {
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    genericName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    strength: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    imageUrl: {
      type: String,
      required: true,
      trim: true,
    },
    imagePublicId: {
      type: String,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    stockQty: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    prescriptionRequired: {
      type: Boolean,
      default: false,
    },
    manufacturer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    expiryDate: {
      type: Date,
      required: true,
    },
    // Soft-delete flag so historical orders keep referencing medicine metadata
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for expiry alert queries and alphabetical catalogue listings
medicineSchema.index({ pharmacyId: 1, isDeleted: 1, expiryDate: 1 });
medicineSchema.index({ pharmacyId: 1, isDeleted: 1, name: 1 });

// Reuse existing compiled model in hot-reload environments
export const MedicineModel: Model<IMedicine> =
  mongoose.models.Medicine ||
  mongoose.model<IMedicine>("Medicine", medicineSchema);
