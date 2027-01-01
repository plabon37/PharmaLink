/**
 * Mongoose model and embedded snapshot schemas for customer medicine orders.
 * Captures immutable point-in-time snapshots of items, delivery address, and prescriptions.
 */
import mongoose, { Document, Model, Schema } from "mongoose";

// Order lifecycle and payment domain types
export type OrderStatus = "pending" | "confirmed" | "delivered" | "cancelled";
export type PaymentMethod = "sslcommerz_demo" | "cod";
export type PaymentChannel = "bkash" | "nagad" | "card";
export type PaymentStatus = "paid" | "paid_demo" | "pending" | "collected" | "failed";

// Snapshot of a single ordered medicine line item at purchase time
export interface IOrderItemSnapshot {
  medicineId: mongoose.Types.ObjectId;
  name: string;
  genericName: string;
  strength: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  prescriptionRequired: boolean;
  lineTotal: number;
}

// Snapshot of the customer's delivery address so later address edits do not alter past orders
export interface IOrderAddressSnapshot {
  fullName: string;
  mobile: string;
  division: string;
  district: string;
  area: string;
  fullAddress: string;
  houseRoad: string;
  deliveryInstructions?: string;
}

// Snapshot of the verified prescription attached to an order requiring Rx medicines
export interface IOrderPrescriptionSnapshot {
  prescriptionId: mongoose.Types.ObjectId;
  imageUrl: string;
  statusLabel: string;
  detectedDoctorName?: string;
}

// Root Order document interface
export interface IOrder extends Document {
  _id: mongoose.Types.ObjectId;
  orderNumber: string;
  customerId: mongoose.Types.ObjectId;
  pharmacyId: mongoose.Types.ObjectId;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentChannel?: PaymentChannel;
  paymentAccount?: string;
  paymentStatus: PaymentStatus;
  transactionId: string;
  paidAt?: Date;
  addressSnapshot: IOrderAddressSnapshot;
  prescriptionSnapshot?: IOrderPrescriptionSnapshot;
  items: IOrderItemSnapshot[];
  subtotal: number;
  distanceKm: number;
  deliveryCharge: number;
  grandTotal: number;
  stockDeducted: boolean;
  stockRestored: boolean;
  cancelledBy?: "customer" | "pharmacy";
  confirmedAt?: Date;
  deliveredAt?: Date;
  cancelledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Embedded sub-schemas (without own _id) for immutable order snapshots
const orderItemSchema = new Schema<IOrderItemSnapshot>(
  {
    medicineId: {
      type: Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
    },
    name: { type: String, required: true },
    genericName: { type: String, required: true },
    strength: { type: String, required: true },
    imageUrl: { type: String, required: true },
    unitPrice: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    prescriptionRequired: { type: Boolean, default: false },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

const orderAddressSchema = new Schema<IOrderAddressSnapshot>(
  {
    fullName: { type: String, required: true },
    mobile: { type: String, required: true },
    division: { type: String, required: true },
    district: { type: String, required: true },
    area: { type: String, required: true },
    fullAddress: { type: String, required: true },
    houseRoad: { type: String, required: true },
    deliveryInstructions: { type: String },
  },
  { _id: false }
);

const orderPrescriptionSchema = new Schema<IOrderPrescriptionSnapshot>(
  {
    prescriptionId: {
      type: Schema.Types.ObjectId,
      ref: "Prescription",
      required: true,
    },
    imageUrl: { type: String, required: true },
    statusLabel: { type: String, required: true },
    detectedDoctorName: { type: String },
  },
  { _id: false }
);

// Main order schema with unique orderNumber/transactionId and stock lifecycle flags
const orderSchema = new Schema<IOrder>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "delivered", "cancelled"],
      default: "pending",
    },
    paymentMethod: {
      type: String,
      enum: ["sslcommerz_demo", "cod"],
      required: true,
    },
    paymentChannel: {
      type: String,
      enum: ["bkash", "nagad", "card"],
    },
    paymentAccount: {
      type: String,
    },
    paymentStatus: {
      type: String,
      enum: ["paid", "paid_demo", "pending", "collected", "failed"],
      required: true,
    },
    transactionId: {
      type: String,
      required: true,
      unique: true,
    },
    paidAt: { type: Date },
    addressSnapshot: {
      type: orderAddressSchema,
      required: true,
    },
    prescriptionSnapshot: {
      type: orderPrescriptionSchema,
    },
    items: {
      type: [orderItemSchema],
      required: true,
    },
    subtotal: { type: Number, required: true },
    distanceKm: { type: Number, required: true },
    deliveryCharge: { type: Number, required: true },
    grandTotal: { type: Number, required: true },
    // Tracks stock reservation & single-use cancellation restoration
    stockDeducted: { type: Boolean, default: true },
    stockRestored: { type: Boolean, default: false },
    cancelledBy: { type: String, enum: ["customer", "pharmacy"] },
    confirmedAt: { type: Date },
    deliveredAt: { type: Date },
    cancelledAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Query indexes for pharmacy order queue and customer order history (newest first)
orderSchema.index({ pharmacyId: 1, createdAt: -1 });
orderSchema.index({ customerId: 1, createdAt: -1 });

export const OrderModel: Model<IOrder> =
  mongoose.models.Order || mongoose.model<IOrder>("Order", orderSchema);
