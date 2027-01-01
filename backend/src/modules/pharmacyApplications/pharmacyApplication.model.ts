// Mongoose model for pharmacy onboarding applications, storing store details,
// uploaded verification documents, Super Admin review state, and initial subscription info.
import mongoose, { Document, Model, Schema } from "mongoose";

// Domain union types for review workflow and initial subscription billing.
export type ApplicationStatus = "pending" | "approved" | "rejected";
export type SubscriptionPlanKey = "free_trial" | "1_month" | "6_months" | "1_year";
export type SubscriptionPaymentChannel = "bkash" | "nagad" | "card" | "free_trial";

// TypeScript representation of a PharmacyApplication MongoDB document.
export interface IPharmacyApplication extends Document {
  _id: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  pharmacyName: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  latitude?: number;
  longitude?: number;
  licenceNumber: string;
  licenceUrl: string;
  licencePublicId: string;
  licenceMimeType: string;
  logoUrl: string;
  logoPublicId: string;
  status: ApplicationStatus;
  rejectionReason?: string;
  subscriptionPlan?: SubscriptionPlanKey;
  subscriptionPlanLabel?: string;
  subscriptionDurationDays?: number;
  subscriptionAmount?: number;
  subscriptionPaymentStatus?: "paid" | "pending" | "refunded";
  subscriptionPaymentChannel?: SubscriptionPaymentChannel;
  subscriptionPaymentAccount?: string;
  subscriptionTransactionId?: string;
  subscriptionPaidAt?: Date;
  submittedAt: Date;
  reviewedAt?: Date;
  reviewedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const pharmacyApplicationSchema = new Schema<IPharmacyApplication>(
  {
    // Reference to the pending User document created for the pharmacy owner.
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    // Store & owner identity and location metadata.
    pharmacyName: {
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
      maxlength: 30,
    },
    address: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    latitude: {
      type: Number,
    },
    longitude: {
      type: Number,
    },
    // Regulatory licence & branding assets stored in Cloudinary.
    licenceNumber: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    licenceUrl: {
      type: String,
      required: true,
      trim: true,
    },
    licencePublicId: {
      type: String,
      required: true,
      trim: true,
    },
    licenceMimeType: {
      type: String,
      required: true,
      trim: true,
    },
    logoUrl: {
      type: String,
      required: true,
      trim: true,
    },
    logoPublicId: {
      type: String,
      required: true,
      trim: true,
    },
    // Super Admin review status and optional rejection feedback.
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    // Snapshot of the subscription plan & payment submitted during registration.
    subscriptionPlan: {
      type: String,
      enum: ["free_trial", "1_month", "6_months", "1_year"],
    },
    subscriptionPlanLabel: {
      type: String,
      trim: true,
    },
    subscriptionDurationDays: {
      type: Number,
    },
    subscriptionAmount: {
      type: Number,
    },
    subscriptionPaymentStatus: {
      type: String,
      enum: ["paid", "pending", "refunded"],
      default: "paid",
    },
    subscriptionPaymentChannel: {
      type: String,
      enum: ["bkash", "nagad", "card", "free_trial"],
    },
    subscriptionPaymentAccount: {
      type: String,
      trim: true,
    },
    subscriptionTransactionId: {
      type: String,
      trim: true,
    },
    subscriptionPaidAt: {
      type: Date,
    },
    // Submission and admin review audit timestamps.
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    reviewedAt: {
      type: Date,
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to speed up Super Admin review queues sorted by newest first.
pharmacyApplicationSchema.index({ status: 1, submittedAt: -1 });

// Reuse existing compiled model during hot-reload to avoid OverwriteModelError.
export const PharmacyApplicationModel: Model<IPharmacyApplication> =
  mongoose.models.PharmacyApplication ||
  mongoose.model<IPharmacyApplication>(
    "PharmacyApplication",
    pharmacyApplicationSchema
  );
