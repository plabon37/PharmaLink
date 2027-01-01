/**
 * OTP Challenge Mongoose Model
 *
 * Tracks short-lived one-time passcode challenges for Super Admin 2FA login
 * and password resets, including attempt limits, resend cooldowns, and TTL cleanup.
 */
import mongoose, { Document, Model, Schema } from "mongoose";

// Supported OTP workflows
export type OtpPurpose = "admin_login" | "admin_password_reset";

// Document shape for an OTP verification record
export interface IOtpChallenge extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  purpose: OtpPurpose;
  otpHash: string;
  expiresAt: Date;
  resendAvailableAt: Date;
  attempts: number;
  maxAttempts: number;
  consumedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Mongoose schema storing SHA-256 hashed OTPs and verification metadata
const otpChallengeSchema = new Schema<IOtpChallenge>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    purpose: {
      type: String,
      enum: ["admin_login", "admin_password_reset"],
      required: true,
      index: true,
    },
    otpHash: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    resendAvailableAt: {
      type: Date,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
    },
    consumedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Automatically clean up expired OTP challenges after 24 hours.
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });

// Reuse compiled model across hot-reloads
export const OtpChallengeModel: Model<IOtpChallenge> =
  mongoose.models.OtpChallenge ||
  mongoose.model<IOtpChallenge>("OtpChallenge", otpChallengeSchema);
