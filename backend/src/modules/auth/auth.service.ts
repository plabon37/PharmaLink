/**
 * Authentication Service
 *
 * Implements credential verification, Super Admin OTP challenge issuance and
 * validation, JWT session creation, and role-specific password management.
 */
import crypto from "crypto";
import { AppError } from "../../utils/AppError";
import {
  signChallengeToken,
  signSessionToken,
  verifyChallengeToken,
} from "../../utils/jwt";
import { sendOtpEmail } from "../../utils/mailer";
import { comparePassword, hashPassword } from "../../utils/password";
import { PharmacyModel } from "../pharmacies/pharmacy.model";
import { PharmacyApplicationModel } from "../pharmacyApplications/pharmacyApplication.model";
import { UserModel } from "../users/user.model";
import { OtpChallengeModel, OtpPurpose } from "./otpChallenge.model";

// OTP lifetime and resend rate-limit constants
const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds

// --- OTP Challenge Helpers ---

/**
 * Backend service: generate six digit otp.
 */
function generateSixDigitOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Backend service: hash otp.
 */
function hashOtp(otp: string): string {
  // Store a one-way SHA-256 digest instead of the raw OTP
  return crypto.createHash("sha256").update(otp).digest("hex");
}

/**
 * Backend service: create and send otp challenge.
 */
async function createAndSendOtpChallenge(
  userId: string,
  email: string,
  purpose: OtpPurpose
) {
  // Invalidate any previous unconsumed challenges for the same user & purpose
  await OtpChallengeModel.updateMany(
    { userId, purpose, consumedAt: { $exists: false } },
    { $set: { consumedAt: new Date() } }
  );

  const otp = generateSixDigitOtp();
  const now = Date.now();
  const expiresAt = new Date(now + OTP_EXPIRY_MS);
  const resendAvailableAt = new Date(now + OTP_RESEND_COOLDOWN_MS);

  // Persist the hashed challenge with expiry, cooldown, and retry cap
  const challenge = await OtpChallengeModel.create({
    userId,
    purpose,
    otpHash: hashOtp(otp),
    expiresAt,
    resendAvailableAt,
    attempts: 0,
    maxAttempts: 5,
  });

  // Deliver the plaintext OTP to the Super Admin's email
  const { deliveredVia } = await sendOtpEmail({
    to: email,
    otp,
    purpose,
  });

  // Bind the challenge ID and purpose into a short-lived signed JWT
  const challengeToken = signChallengeToken(
    userId,
    challenge._id.toString(),
    purpose
  );

  return {
    challengeToken,
    expiresAt: expiresAt.toISOString(),
    resendAvailableAt: resendAvailableAt.toISOString(),
    deliveredVia,
  };
}

// --- Super Admin Authentication & Password Reset ---

/**
 * Backend service: initiate admin login. Used in: auth.controller.ts.
 */
export async function initiateAdminLogin(email: string, password: string) {
  const normalizedEmail = email.toLowerCase();
  const admin = await UserModel.findOne({
    email: normalizedEmail,
    role: "super_admin",
  }).select("+passwordHash");

  if (!admin) {
    throw new AppError("Invalid email or password", 401);
  }

  if (admin.accountStatus === "suspended") {
    throw new AppError("This Super Admin account is suspended.", 403);
  }

  const isMatch = await comparePassword(password, admin.passwordHash);
  if (!isMatch) {
    throw new AppError("Invalid email or password", 401);
  }

  // Credentials are valid; issue the 2FA OTP challenge
  return createAndSendOtpChallenge(
    admin._id.toString(),
    admin.email,
    "admin_login"
  );
}

/**
 * Backend service: validate otp challenge.
 */
async function validateOtpChallenge(
  challengeToken: string,
  otp: string,
  expectedPurpose: OtpPurpose
) {
  // Verify JWT signature and expiration of the challenge token
  let decoded;
  try {
    decoded = verifyChallengeToken(challengeToken);
  } catch {
    throw new AppError(
      "Verification session expired or invalid. Please start again.",
      401
    );
  }

  if (decoded.purpose !== expectedPurpose) {
    throw new AppError("Invalid verification purpose.", 400);
  }

  const challenge = await OtpChallengeModel.findById(decoded.challengeId);
  if (!challenge || challenge.userId.toString() !== decoded.sub) {
    throw new AppError("OTP challenge not found. Please request a new code.", 404);
  }

  if (challenge.consumedAt) {
    throw new AppError("This OTP has already been used. Please request a new code.", 400);
  }

  if (challenge.expiresAt.getTime() < Date.now()) {
    throw new AppError("OTP has expired. Please resend a new code.", 400);
  }

  if (challenge.attempts >= challenge.maxAttempts) {
    throw new AppError(
      "Maximum OTP attempts exceeded. Please request a new code.",
      429
    );
  }

  // Compare hashed OTP and increment failed attempt counter on mismatch
  const incomingHash = hashOtp(otp);
  if (incomingHash !== challenge.otpHash) {
    challenge.attempts += 1;
    await challenge.save();
    const remaining = Math.max(0, challenge.maxAttempts - challenge.attempts);
    throw new AppError(
      remaining > 0
        ? `Invalid OTP code. ${remaining} attempt(s) remaining.`
        : "Maximum OTP attempts exceeded. Please request a new code.",
      400
    );
  }

  // Mark challenge as consumed so the OTP cannot be replayed
  challenge.consumedAt = new Date();
  await challenge.save();

  return decoded.sub;
}

/**
 * Backend service: verify admin login otp. Used in: auth.controller.ts.
 */
export async function verifyAdminLoginOtp(challengeToken: string, otp: string) {
  const userId = await validateOtpChallenge(challengeToken, otp, "admin_login");

  const admin = await UserModel.findById(userId).lean();
  if (!admin || admin.role !== "super_admin") {
    throw new AppError("Super Admin account not found.", 404);
  }

  if (admin.accountStatus === "suspended") {
    throw new AppError("This Super Admin account is suspended.", 403);
  }

  // OTP verified; issue the authenticated session JWT
  const sessionToken = signSessionToken(admin._id.toString(), admin.role);

  return {
    sessionToken,
    user: {
      id: admin._id.toString(),
      role: admin.role,
      name: admin.name,
      email: admin.email,
      accountStatus: admin.accountStatus,
    },
  };
}

/**
 * Backend service: resend admin otp. Used in: auth.controller.ts, auth.validation.ts, page.tsx, page.tsx.
 */
export async function resendAdminOtp(challengeToken: string) {
  let decoded;
  try {
    decoded = verifyChallengeToken(challengeToken);
  } catch {
    throw new AppError(
      "Verification session expired or invalid. Please log in again.",
      401
    );
  }

  const challenge = await OtpChallengeModel.findById(decoded.challengeId);
  if (!challenge || challenge.userId.toString() !== decoded.sub) {
    throw new AppError("OTP challenge not found.", 404);
  }

  if (challenge.consumedAt) {
    throw new AppError("This verification session is no longer active.", 400);
  }

  // Enforce the 60-second resend cooldown
  const now = Date.now();
  if (challenge.resendAvailableAt.getTime() > now) {
    const waitSeconds = Math.ceil(
      (challenge.resendAvailableAt.getTime() - now) / 1000
    );
    throw new AppError(
      `Please wait ${waitSeconds} second(s) before requesting a new OTP.`,
      429
    );
  }

  const admin = await UserModel.findById(decoded.sub).lean();
  if (!admin || admin.role !== "super_admin") {
    throw new AppError("Super Admin account not found.", 404);
  }

  // Rotate OTP, reset attempt counter, and refresh expiry/cooldown windows
  const otp = generateSixDigitOtp();
  const expiresAt = new Date(now + OTP_EXPIRY_MS);
  const resendAvailableAt = new Date(now + OTP_RESEND_COOLDOWN_MS);

  challenge.otpHash = hashOtp(otp);
  challenge.expiresAt = expiresAt;
  challenge.resendAvailableAt = resendAvailableAt;
  challenge.attempts = 0;
  await challenge.save();

  const { deliveredVia } = await sendOtpEmail({
    to: admin.email,
    otp,
    purpose: challenge.purpose,
  });

  const freshToken = signChallengeToken(
    admin._id.toString(),
    challenge._id.toString(),
    challenge.purpose
  );

  return {
    challengeToken: freshToken,
    expiresAt: expiresAt.toISOString(),
    resendAvailableAt: resendAvailableAt.toISOString(),
    deliveredVia,
  };
}

/**
 * Backend service: initiate admin forgot password. Used in: auth.controller.ts.
 */
export async function initiateAdminForgotPassword(email: string) {
  const normalizedEmail = email.toLowerCase();
  const admin = await UserModel.findOne({
    email: normalizedEmail,
    role: "super_admin",
  }).lean();

  if (!admin) {
    throw new AppError("No Super Admin account found with this email.", 404);
  }

  return createAndSendOtpChallenge(
    admin._id.toString(),
    admin.email,
    "admin_password_reset"
  );
}

/**
 * Backend service: reset admin password. Used in: auth.controller.ts.
 */
export async function resetAdminPassword(
  challengeToken: string,
  otp: string,
  newPassword: string
) {
  const userId = await validateOtpChallenge(
    challengeToken,
    otp,
    "admin_password_reset"
  );

  const admin = await UserModel.findById(userId).select("+passwordHash");
  if (!admin || admin.role !== "super_admin") {
    throw new AppError("Super Admin account not found.", 404);
  }

  admin.passwordHash = await hashPassword(newPassword);
  await admin.save();

  return { updated: true };
}

// --- Pharmacy Owner Authentication ---

/**
 * Backend service: login pharmacy owner. Used in: auth.controller.ts.
 */
export async function loginPharmacyOwner(email: string, password: string) {
  const normalizedEmail = email.toLowerCase();
  const owner = await UserModel.findOne({
    email: normalizedEmail,
    role: "pharmacy_owner",
  }).select("+passwordHash");

  if (!owner) {
    throw new AppError("Invalid email or password.", 401);
  }

  const isMatch = await comparePassword(password, owner.passwordHash);
  if (!isMatch) {
    throw new AppError("Invalid email or password.", 401);
  }

  if (owner.accountStatus === "suspended") {
    throw new AppError(
      "Your pharmacy account has been suspended by Super Admin.",
      403
    );
  }

  // Surface rejection reason or pending-approval notice for unapproved pharmacies
  if (owner.accountStatus === "pending") {
    const application = await PharmacyApplicationModel.findOne({
      ownerId: owner._id,
    }).lean();

    if (application?.status === "rejected") {
      throw new AppError(
        `Your pharmacy application was rejected${
          application.rejectionReason
            ? `: ${application.rejectionReason}`
            : "."
        } Please update and resubmit your application.`,
        403
      );
    }

    throw new AppError(
      "Your pharmacy application is still pending Super Admin approval.",
      403
    );
  }

  const pharmacy = await PharmacyModel.findOne({ ownerId: owner._id }).lean();
  if (!pharmacy) {
    throw new AppError(
      "Pharmacy store record not found. Please contact Super Admin.",
      403
    );
  }

  // Allow login when suspended solely due to expired subscription so owner can renew
  if (pharmacy.isSuspended && pharmacy.suspendedReason !== "subscription_expired") {
    throw new AppError(
      "Your pharmacy store is currently suspended by Super Admin.",
      403
    );
  }

  const sessionToken = signSessionToken(owner._id.toString(), owner.role);

  return {
    sessionToken,
    user: {
      id: owner._id.toString(),
      role: owner.role,
      name: owner.name,
      email: owner.email,
      mobile: owner.mobile,
      accountStatus: owner.accountStatus,
    },
    pharmacy: {
      id: pharmacy._id.toString(),
      name: pharmacy.name,
      logoUrl: pharmacy.logoUrl,
      address: pharmacy.address,
      phone: pharmacy.phone,
      isManuallyClosed: pharmacy.isManuallyClosed,
    },
  };
}

// --- Customer Registration & Login ---

/**
 * Backend service: register customer account. Used in: auth.controller.ts.
 */
export async function registerCustomerAccount(input: {
  name: string;
  email: string;
  mobile: string;
  password: string;
}) {
  const normalizedMobile = input.mobile.trim();
  const existing = await UserModel.findOne({
    role: "customer",
    mobile: normalizedMobile,
  }).lean();

  if (existing) {
    throw new AppError(
      "A customer account with this mobile number already exists.",
      409
    );
  }

  // Hash password and immediately activate customer account
  const passwordHash = await hashPassword(input.password);
  const customer = await UserModel.create({
    role: "customer",
    name: input.name,
    email: input.email.toLowerCase(),
    mobile: normalizedMobile,
    passwordHash,
    accountStatus: "active",
  });

  const sessionToken = signSessionToken(customer._id.toString(), customer.role);

  return {
    sessionToken,
    user: {
      id: customer._id.toString(),
      role: customer.role,
      name: customer.name,
      email: customer.email,
      mobile: customer.mobile,
      accountStatus: customer.accountStatus,
    },
  };
}

/**
 * Backend service: login customer account. Used in: auth.controller.ts.
 */
export async function loginCustomerAccount(mobile: string, password: string) {
  const normalizedMobile = mobile.trim();
  const customer = await UserModel.findOne({
    role: "customer",
    mobile: normalizedMobile,
  }).select("+passwordHash");

  if (!customer) {
    throw new AppError("Invalid mobile number or password.", 401);
  }

  const isMatch = await comparePassword(password, customer.passwordHash);
  if (!isMatch) {
    throw new AppError("Invalid mobile number or password.", 401);
  }

  if (customer.accountStatus === "suspended") {
    throw new AppError(
      "Your customer account has been suspended. Please contact support.",
      403
    );
  }

  const sessionToken = signSessionToken(customer._id.toString(), customer.role);

  return {
    sessionToken,
    user: {
      id: customer._id.toString(),
      role: customer.role,
      name: customer.name,
      email: customer.email,
      mobile: customer.mobile,
      accountStatus: customer.accountStatus,
    },
  };
}

// --- Password Recovery & Account Password Change ---

/**
 * Backend service: forgot customer password. Used in: auth.controller.ts.
 */
export async function forgotCustomerPassword(
  mobile: string,
  newPassword: string
) {
  const customer = await UserModel.findOne({
    role: "customer",
    mobile: mobile.trim(),
  });

  if (!customer) {
    throw new AppError(
      "No customer account found with this mobile number.",
      404
    );
  }

  customer.passwordHash = await hashPassword(newPassword);
  await customer.save();
}

/**
 * Backend service: forgot pharmacy password. Used in: auth.controller.ts.
 */
export async function forgotPharmacyPassword(
  email: string,
  newPassword: string
) {
  const owner = await UserModel.findOne({
    role: "pharmacy_owner",
    email: email.trim().toLowerCase(),
  });

  if (!owner) {
    throw new AppError(
      "No pharmacy account found with this email address.",
      404
    );
  }

  owner.passwordHash = await hashPassword(newPassword);
  await owner.save();
}

/**
 * Backend service: change account password. Used in: auth.controller.ts.
 */
export async function changeAccountPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
) {
  const user = await UserModel.findById(userId).select("+passwordHash");
  if (!user) {
    throw new AppError("Account not found.", 404);
  }

  // Verify existing password before updating the stored hash
  const isMatch = await comparePassword(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new AppError("Current password is incorrect.", 401);
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();
}
