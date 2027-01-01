// MongoDB connection management and connection-state reporting via Mongoose.
import mongoose from "mongoose";
import { env } from "./env";

export type DatabaseStatus =
  | "connected"
  | "connecting"
  | "disconnected"
  | "disconnecting"
  | "not_configured";

/**
 * Backend helper: connect database. Used in: server.ts.
 */
export async function connectDatabase(): Promise<void> {
  // Allow booting in environments without a database URI configured (e.g. partial local setup)
  if (!env.MONGODB_URI) {
    console.warn(
      "[DB] MONGODB_URI is not set in backend/.env. Server started without a database connection."
    );
    return;
  }

  try {
    await mongoose.connect(env.MONGODB_URI);
    console.log("[DB] Connected to MongoDB successfully.");
  } catch (error) {
    console.error("[DB] MongoDB connection error:", error);
    throw error;
  }
}

/**
 * Backend helper: get database status. Used in: health.routes.ts.
 */
export function getDatabaseStatus(): DatabaseStatus {
  if (!env.MONGODB_URI) {
    return "not_configured";
  }

  // Translate Mongoose numeric readyState codes (0..3) into readable status labels
  switch (mongoose.connection.readyState) {
    case 1:
      return "connected";
    case 2:
      return "connecting";
    case 3:
      return "disconnecting";
    default:
      return "disconnected";
  }
}
