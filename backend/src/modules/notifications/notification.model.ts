import mongoose, { Document, Model, Schema } from "mongoose";

export type NotificationType =
  | "new_order"
  | "order_confirmed"
  | "order_delivered"
  | "order_cancelled"
  | "low_stock"
  | "medicine_expiry"
  | "new_pharmacy_application"
  | "subscription_expiring"
  | "subscription_expired";

export interface INotification extends Document {
  _id: mongoose.Types.ObjectId;
  recipientId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityId?: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: [
        "new_order",
        "order_confirmed",
        "order_delivered",
        "order_cancelled",
        "low_stock",
        "medicine_expiry",
        "new_pharmacy_application",
        "subscription_expiring",
        "subscription_expired",
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    relatedEntityId: { type: String, trim: true },
    isRead: { type: Boolean, default: false },
    readAt: { type: Date },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

notificationSchema.index({ recipientId: 1, isRead: 1, createdAt: -1 });

export const NotificationModel: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", notificationSchema);
