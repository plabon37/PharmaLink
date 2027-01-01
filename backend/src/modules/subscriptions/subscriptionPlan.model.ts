// Mongoose model defining configurable paid subscription plan tiers (1_month, 6_months, 1_year).
import mongoose, { Document, Model, Schema } from "mongoose";

// Canonical keys for purchasable pharmacy subscription plans.
export type SubscriptionPlanKey = "1_month" | "6_months" | "1_year";

// TypeScript representation of a SubscriptionPlan MongoDB document.
export interface ISubscriptionPlan extends Document {
  _id: mongoose.Types.ObjectId;
  key: SubscriptionPlanKey;
  label: string;
  durationDays: number;
  price: number;
  description: string;
  isActive: boolean;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionPlanSchema = new Schema<ISubscriptionPlan>(
  {
    // Unique plan identifier used across registration, renewal, and pricing updates.
    key: {
      type: String,
      enum: ["1_month", "6_months", "1_year"],
      required: true,
      unique: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    durationDays: {
      type: Number,
      required: true,
      min: 1,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // Super Admin user who last modified this plan's price.
    updatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

// Reuse existing compiled model during hot-reload to avoid OverwriteModelError.
export const SubscriptionPlanModel: Model<ISubscriptionPlan> =
  mongoose.models.SubscriptionPlan ||
  mongoose.model<ISubscriptionPlan>(
    "SubscriptionPlan",
    subscriptionPlanSchema
  );
