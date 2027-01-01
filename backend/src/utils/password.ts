// Password hashing and verification wrappers around bcryptjs.
import bcrypt from "bcryptjs";

// Cost factor for bcrypt salt generation
const SALT_ROUNDS = 12;

/**
 * Backend utility: hash password. Used in: adminSeed.ts, auth.service.ts, pharmacyApplication.service.ts, syncAdmin.ts.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  return bcrypt.hash(plainPassword, SALT_ROUNDS);
}

/**
 * Backend utility: compare password. Used in: auth.service.ts, pharmacyApplication.service.ts.
 */
export async function comparePassword(
  plainPassword: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, passwordHash);
}
