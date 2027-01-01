// Mongoose User model supporting super_admin, pharmacy_owner, and customer accounts with role-scoped uniqueness indexes.
import mongoose, { Document, Model, Schema } from "mongoose";

export type UserRole = "super_admin" | "pharmacy_owner" | "customer";
export type AccountStatus = "active" | "pending" | "suspended";

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  role: UserRole;
  name: string;
  email: string;
  mobile?: string;
  passwordHash: string;
  accountStatus: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
}

// Core user schema shared across all PharmaLink account roles
const userSchema = new Schema<IUser>(
  {
    role: {
      type: String,
      enum: ["super_admin", "pharmacy_owner", "customer"],
      required: true,
      index: true,
    },
    name: {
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
    mobile: {
      type: String,
      trim: true,
    },
    // Excluded from default queries; explicitly select("+passwordHash") during authentication
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    accountStatus: {
      type: String,
      enum: ["active", "pending", "suspended"],
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Super Admin and Pharmacy Owner emails must be unique; Customer emails may repeat per approved rule.
userSchema.index(
  { email: 1, role: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: { $in: ["super_admin", "pharmacy_owner"] },
    },
  }
);

// Customer login uses unique mobile number.
userSchema.index(
  { mobile: 1, role: 1 },
  {
    unique: true,
    partialFilterExpression: {
      role: "customer",
      mobile: { $exists: true, $type: "string" },
    },
  }
);

export const UserModel: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>("User", userSchema);
