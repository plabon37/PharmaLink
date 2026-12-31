import { env } from "../../config/env";
import { hashPassword } from "../../utils/password";
import { UserModel } from "../users/user.model";

/**
 * Backend helper: ensure super admin seeded. Used in: server.ts.
 */
export async function ensureSuperAdminSeeded(): Promise<void> {
  if (!env.MONGODB_URI) {
    return;
  }

  const normalizedEmail = env.ADMIN_EMAIL.toLowerCase();
  const existingAdmin = await UserModel.findOne({ role: "super_admin" });

  if (existingAdmin) {
    if (existingAdmin.email !== normalizedEmail) {
      existingAdmin.email = normalizedEmail;
      await existingAdmin.save();
      console.log(`[Seed] Super Admin email updated to (${normalizedEmail}).`);
    }
    return;
  }

  const passwordHash = await hashPassword(env.ADMIN_PASSWORD);
  await UserModel.create({
    role: "super_admin",
    name: env.ADMIN_NAME,
    email: normalizedEmail,
    passwordHash,
    accountStatus: "active",
  });

  console.log(`[Seed] Default Super Admin created (${normalizedEmail}).`);
}
