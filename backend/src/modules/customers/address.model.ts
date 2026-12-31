import mongoose, { Document, Model, Schema } from "mongoose";

export interface IAddress extends Document {
  _id: mongoose.Types.ObjectId;
  customerId: mongoose.Types.ObjectId;
  fullName: string;
  mobile: string;
  division: string;
  district: string;
  area: string;
  fullAddress: string;
  houseRoad: string;
  deliveryInstructions?: string;
  latitude?: number;
  longitude?: number;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const addressSchema = new Schema<IAddress>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 120 },
    mobile: { type: String, required: true, trim: true, maxlength: 20 },
    division: { type: String, required: true, trim: true, maxlength: 80 },
    district: { type: String, required: true, trim: true, maxlength: 80 },
    area: { type: String, required: true, trim: true, maxlength: 120 },
    fullAddress: { type: String, required: true, trim: true, maxlength: 300 },
    houseRoad: { type: String, required: true, trim: true, maxlength: 160 },
    deliveryInstructions: { type: String, trim: true, maxlength: 300 },
    latitude: { type: Number },
    longitude: { type: Number },
    isDefault: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  }
);

addressSchema.index({ customerId: 1, isDefault: -1, createdAt: -1 });

export const AddressModel: Model<IAddress> =
  mongoose.models.Address || mongoose.model<IAddress>("Address", addressSchema);
