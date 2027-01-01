/**
 * Activity Log Mongoose Model
 *
 * Stores an immutable audit trail of administrative actions performed by Super Admins
 * across pharmacy applications, pharmacies, customers, and subscription plans.
 */
import mongoose, { Document, Model, Schema } from "mongoose";

// Supported audit action identifiers recorded when an admin mutates platform state
export type ActivityActionType =
  | "pharmacy_approved"
  | "pharmacy_rejected"
  | "pharmacy_suspended"
  | "pharmacy_reactivated"
  | "customer_suspended"
  | "customer_reactivated"
  | "subscription_pricing_updated"
  | "subscription_free_granted";

// Document shape for an individual admin audit log entry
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

// Mongoose schema recording who performed the action, target entity, and summary details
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
    // Append-only audit entries only need a creation timestamp
    timestamps: { createdAt: true, updatedAt: false },
  }
);

// Index newest-first to optimize paginated audit log queries
activityLogSchema.index({ createdAt: -1 });

// Reuse compiled model across hot-reloads
export const ActivityLogModel: Model<IActivityLog> =
  mongoose.models.ActivityLog ||
  mongoose.model<IActivityLog>("ActivityLog", activityLogSchema);
