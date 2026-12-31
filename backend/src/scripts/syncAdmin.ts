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

  const normalizedEmail = env.ADMIN_EMAIL.toLowerCase();
  const passwordHash = await hashPassword(env.ADMIN_PASSWORD);

  const existingAdmin = await UserModel.findOne({ role: "super_admin" });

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

void syncAdmin().catch((error) => {
  console.error("[Sync] Failed:", error);
  process.exit(1);
});
