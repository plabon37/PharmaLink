import mongoose, { Document, Model, Schema } from "mongoose";
import { SubscriptionPlanKey } from "./subscriptionPlan.model";

export type SubscriptionPaymentType = "registration" | "renewal" | "free_grant" | "free_trial" | "backfill";
export type SubscriptionPaymentChannelType = "bkash" | "nagad" | "card" | "admin_free" | "free_trial" | "system_backfill";

export interface ISubscriptionPayment extends Document {
  _id: mongoose.Types.ObjectId;
  pharmacyId?: mongoose.Types.ObjectId;
  applicationId: mongoose.Types.ObjectId;
  ownerId: mongoose.Types.ObjectId;
  pharmacyName: string;
  ownerName: string;
  email: string;
  planKey: SubscriptionPlanKey | "free_trial";
  planLabel: string;
  durationDays: number;
  amount: number;
  paymentType: SubscriptionPaymentType;
  paymentChannel: SubscriptionPaymentChannelType;
  paymentAccount?: string;
  transactionId: string;
  paymentStatus: "paid" | "refunded";
  periodStart: Date;
  periodEnd: Date;
  paidAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const subscriptionPaymentSchema = new Schema<ISubscriptionPayment>(
  {
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      index: true,
    },
    applicationId: {
      type: Schema.Types.ObjectId,
      ref: "PharmacyApplication",
      required: true,
      index: true,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    pharmacyName: { type: String, required: true, trim: true },
    ownerName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    planKey: {
      type: String,
      enum: ["free_trial", "1_month", "6_months", "1_year"],
      required: true,
    },
    planLabel: { type: String, required: true, trim: true },
    durationDays: { type: Number, required: true },
    amount: { type: Number, required: true, min: 0 },
    paymentType: {
      type: String,
      enum: ["registration", "renewal", "free_grant", "free_trial", "backfill"],
      required: true,
    },
    paymentChannel: {
      type: String,
      enum: ["bkash", "nagad", "card", "admin_free", "free_trial", "system_backfill"],
      required: true,
    },
    paymentAccount: { type: String, trim: true },
    transactionId: { type: String, required: true, unique: true, trim: true },
    paymentStatus: { type: String, enum: ["paid", "refunded"], default: "paid" },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    paidAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

subscriptionPaymentSchema.index({ paidAt: -1 });

export const SubscriptionPaymentModel: Model<ISubscriptionPayment> =
  mongoose.models.SubscriptionPayment ||
  mongoose.model<ISubscriptionPayment>(
    "SubscriptionPayment",
    subscriptionPaymentSchema
  );
