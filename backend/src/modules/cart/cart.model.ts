/**
 * Mongoose schema and TypeScript interfaces for persistent shopping carts.
 * Supports single-pharmacy carts owned by either a logged-in customer or a guest cookie key.
 */
import mongoose, { Document, Model, Schema } from "mongoose";

// Embedded line-item shape representing a reserved medicine quantity in a cart.
export interface ICartItem {
  medicineId: mongoose.Types.ObjectId;
  quantity: number;
}

// Cart document interface supporting either customerId or guestKey ownership.
export interface ICart extends Document {
  _id: mongoose.Types.ObjectId;
  customerId?: mongoose.Types.ObjectId;
  guestKey?: string;
  pharmacyId?: mongoose.Types.ObjectId;
  items: ICartItem[];
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Sub-schema for individual cart items (no separate _id per line item).
const cartItemSchema = new Schema<ICartItem>(
  {
    medicineId: {
      type: Schema.Types.ObjectId,
      ref: "Medicine",
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false }
);

// Top-level cart schema enforcing one active cart per customer or guest key.
const cartSchema = new Schema<ICart>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      sparse: true,
      unique: true,
    },
    guestKey: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
    // Indexed expiration timestamp used to clean up abandoned guest carts.
    expiresAt: {
      type: Date,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Reuse existing compiled model in watch/test reloads, otherwise register "Cart".
export const CartModel: Model<ICart> =
  mongoose.models.Cart || mongoose.model<ICart>("Cart", cartSchema);
