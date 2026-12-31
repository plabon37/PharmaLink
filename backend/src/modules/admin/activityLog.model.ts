import mongoose, { Document, Model, Schema } from "mongoose";

export type ActivityActionType =
  | "pharmacy_approved"
  | "pharmacy_rejected"
  | "pharmacy_suspended"
  | "pharmacy_reactivated"
  | "customer_suspended"
  | "customer_reactivated"
  | "subscription_pricing_updated"
  | "subscription_free_granted";

export interface IActivityLog extends Document {
  _id: mongoose.Types.ObjectId;
  adminId: mongoose.Types.ObjectId;
  actionType: ActivityActionType;
  targetType:
    | "pharmacy_application"
    | "pharmacy"
    | "customer"
    | "subscription_plan";
  targetId: mongoose.Types.ObjectId;
  details: string;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    adminId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    actionType: {
      type: String,
      enum: [
        "pharmacy_approved",
        "pharmacy_rejected",
        "pharmacy_suspended",
        "pharmacy_reactivated",
        "customer_suspended",
        "customer_reactivated",
        "subscription_pricing_updated",
        "subscription_free_granted",
      ],
      required: true,
    },
    targetType: {
      type: String,
      enum: [
        "pharmacy_application",
        "pharmacy",
        "customer",
        "subscription_plan",
      ],
      required: true,
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    details: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

activityLogSchema.index({ createdAt: -1 });

export const ActivityLogModel: Model<IActivityLog> =
  mongoose.models.ActivityLog ||
  mongoose.model<IActivityLog>("ActivityLog", activityLogSchema);
