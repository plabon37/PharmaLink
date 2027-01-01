/**
 * Mongoose model and schema for approved Pharmacy storefronts.
 * Stores profile details, 2dsphere GeoJSON coordinates, schedule, delivery fee slabs, and subscription state.
 */
import mongoose, { Document, Model, Schema } from "mongoose";

// Distance-tiered delivery fee bracket (1 km to 5 km)
export interface IDeliverySlab {
  upperDistanceKm: 1 | 2 | 3 | 4 | 5;
  chargeAmount: number;
}

// TypeScript interface for a persisted Pharmacy document
export interface IPharmacy extends Document {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  applicationId: mongoose.Types.ObjectId;
  name: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  description?: string;
  logoUrl: string;
  licenceNumber: string;
  location?: {
    type: "Point";
    coordinates: [number, number]; // [lng, lat]
  };
  openingTime: string;
  closingTime: string;
  weeklyOffDay?: string;
  isManuallyClosed: boolean;
  approvalStatus: "approved";
  isSuspended: boolean;
  suspendedReason?: "admin" | "subscription_expired";
  subscriptionAdminOverride?: boolean;
  subscriptionWarningSentFor?: Date;
  lowStockThreshold: number;
  expiryAlertDays: number;
  deliverySlabs: IDeliverySlab[];
  subscriptionPlan?: "free_trial" | "1_month" | "6_months" | "1_year";
  subscriptionPlanLabel?: string;
  subscriptionAmount?: number;
  subscriptionStartDate?: Date;
  subscriptionEndDate?: Date;
  subscriptionTransactionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Sub-schema for each distance slab entry
const deliverySlabSchema = new Schema<IDeliverySlab>(
  {
    upperDistanceKm: {
      type: Number,
      enum: [1, 2, 3, 4, 5],
      required: true,
    },
    chargeAmount: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

// Sub-schema for GeoJSON Point coordinates ([longitude, latitude])
const geoPointSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["Point"],
      required: true,
    },
    coordinates: {
      type: [Number],
      required: true,
    },
  },
  { _id: false }
);

// Default delivery pricing assigned to newly onboarded pharmacies (10 BDT per km bracket)
const DEFAULT_DELIVERY_SLABS: IDeliverySlab[] = [
  { upperDistanceKm: 1, chargeAmount: 10 },
  { upperDistanceKm: 2, chargeAmount: 20 },
  { upperDistanceKm: 3, chargeAmount: 30 },
  { upperDistanceKm: 4, chargeAmount: 40 },
  { upperDistanceKm: 5, chargeAmount: 50 },
];

// Core pharmacy schema
const pharmacySchema = new Schema<IPharmacy>(
  {
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "PharmacyApplication",
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    ownerName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    logoUrl: {
      type: String,
      required: true,
      trim: true,
    },
    licenceNumber: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: geoPointSchema,
      default: undefined,
    },
    // Operating hours stored in 24-hour HH:mm format (Asia/Dhaka)
    openingTime: {
      type: String,
      default: "00:00",
    },
    closingTime: {
      type: String,
      default: "23:59",
    },
    weeklyOffDay: {
      type: String,
      default: "",
    },
    isManuallyClosed: {
      type: Boolean,
      default: false,
    },
    approvalStatus: {
      type: String,
      enum: ["approved"],
      default: "approved",
    },
    // Moderation and subscription-expiry suspension state
    isSuspended: {
      type: Boolean,
      default: false,
      index: true,
    },
    suspendedReason: {
      type: String,
      enum: ["admin", "subscription_expired"],
    },
    subscriptionAdminOverride: {
      type: Boolean,
      default: false,
    },
    subscriptionWarningSentFor: {
      type: Date,
    },
    // Inventory alert configuration defaults
    lowStockThreshold: {
      type: Number,
      default: 10,
      min: 0,
    },
    expiryAlertDays: {
      type: Number,
      default: 30,
      min: 1,
    },
    deliverySlabs: {
      type: [deliverySlabSchema],
      default: () => DEFAULT_DELIVERY_SLABS,
    },
    // Active subscription plan metadata
    subscriptionPlan: {
      type: String,
      enum: ["free_trial", "1_month", "6_months", "1_year"],
    },
    subscriptionPlanLabel: {
      type: String,
      trim: true,
    },
    subscriptionAmount: {
      type: Number,
    },
    subscriptionStartDate: {
      type: Date,
    },
    subscriptionEndDate: {
      type: Date,
    },
    subscriptionTransactionId: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Sparse 2dsphere index enables geospatial proximity discovery for pharmacies with pinned locations
pharmacySchema.index({ location: "2dsphere" }, { sparse: true });

export const PharmacyModel: Model<IPharmacy> =
  mongoose.models.Pharmacy ||
  mongoose.model<IPharmacy>("Pharmacy", pharmacySchema);
