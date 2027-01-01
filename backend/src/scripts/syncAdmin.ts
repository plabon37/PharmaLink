// Standalone CLI script to create or update the Super Admin user from environment variables.
import mongoose from "mongoose";
import { env } from "../config/env";
import { UserModel } from "../modules/users/user.model";
import { hashPassword } from "../utils/password";

/**
 * CLI script helper: sync admin.
 */
async function syncAdmin(): Promise<void> {
  if (!env.MONGODB_URI) {
    console.error("MONGODB_URI is not set in backend/.env");
    process.exit(1);
  }

  await mongoose.connect(env.MONGODB_URI);

  // Normalize email and hash the configured admin password before upserting
  const normalizedEmail = env.ADMIN_EMAIL.toLowerCase();
  const passwordHash = await hashPassword(env.ADMIN_PASSWORD);

  const existingAdmin = await UserModel.findOne({ role: "super_admin" });

  // Update the existing super admin in place, or create a new record if none exists
  if (existingAdmin) {
    existingAdmin.name = env.ADMIN_NAME;
    existingAdmin.email = normalizedEmail;
    existingAdmin.passwordHash = passwordHash;
    existingAdmin.accountStatus = "active";
    await existingAdmin.save();
    console.log(`[Sync] Super Admin updated (${normalizedEmail}).`);
  } else {
    await UserModel.create({
      role: "super_admin",
      name: env.ADMIN_NAME,
      email: normalizedEmail,
      passwordHash,
      accountStatus: "active",
    });
    console.log(`[Sync] Super Admin created (${normalizedEmail}).`);
  }

  await mongoose.disconnect();
}

// Execute immediately when run as a CLI script
void syncAdmin().catch((error) => {
  console.error("[Sync] Failed:", error);
  process.exit(1);
});
