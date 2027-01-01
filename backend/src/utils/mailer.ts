// Outbound transactional email helpers (admin OTPs and pharmacy approval notices) via Nodemailer.
import nodemailer from "nodemailer";
import { env } from "../config/env";
import { AppError } from "./AppError";

interface SendOtpEmailParams {
  to: string;
  otp: string;
  purpose: "admin_login" | "admin_password_reset";
}

/**
 * Backend utility: is smtp configured.
 */
function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

/**
 * Backend utility: send otp email. Used in: auth.service.ts.
 */
export async function sendOtpEmail({
  to,
  otp,
  purpose,
}: SendOtpEmailParams): Promise<{ deliveredVia: "smtp" | "dev_console" }> {
  // Tailor subject and copy to login vs. password reset flow
  const subject =
    purpose === "admin_login"
      ? "PharmaLink Super Admin Login OTP"
      : "PharmaLink Super Admin Password Reset OTP";

  const actionText =
    purpose === "admin_login"
      ? "complete your Super Admin login"
      : "reset your Super Admin password";

  // Fall back to console OTP logging in non-production when SMTP is unconfigured
  if (!isSmtpConfigured()) {
    if (env.NODE_ENV === "production") {
      throw new AppError(
        "Email service is not configured on the server.",
        500
      );
    }

    console.warn(
      `[Mailer] SMTP is not configured in backend/.env. Dev OTP for ${to} (${purpose}): ${otp}`
    );
    return { deliveredVia: "dev_console" };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject,
    text: `Your PharmaLink verification code to ${actionText} is: ${otp}. It expires in 5 minutes.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #059669; margin-top: 0;">PharmaLink Verification</h2>
        <p style="color: #334155;">Use the following one-time password (OTP) to ${actionText}:</p>
        <div style="margin: 20px 0; padding: 14px; background: #f1f5f9; border-radius: 8px; text-align: center; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #0f172a;">
          ${otp}
        </div>
        <p style="color: #64748b; font-size: 13px;">This code expires in 5 minutes. If you did not request this, please ignore this email.</p>
      </div>
    `,
  });

  console.log(`[Mailer] OTP email sent to ${to} (${purpose}).`);
  return { deliveredVia: "smtp" };
}

interface SendPharmacyApprovedEmailParams {
  to: string;
  ownerName: string;
  pharmacyName: string;
}

/**
 * Backend utility: send pharmacy approved email. Used in: admin.service.ts.
 */
export async function sendPharmacyApprovedEmail({
  to,
  ownerName,
  pharmacyName,
}: SendPharmacyApprovedEmailParams): Promise<{
  deliveredVia: "smtp" | "dev_console";
}> {
  const loginUrl = `${env.CLIENT_URL}/pharmacy/login`;

  // Skip sending in dev environments when SMTP credentials are absent
  if (!isSmtpConfigured()) {
    console.warn(
      `[Mailer] SMTP is not configured. Approval email for ${to} (${pharmacyName}) skipped in dev.`
    );
    return { deliveredVia: "dev_console" };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: `PharmaLink: "${pharmacyName}" Has Been Approved!`,
    text: `Hello ${ownerName},\n\nCongratulations! Your pharmacy "${pharmacyName}" has been approved by the PharmaLink Super Admin.\n\nYou can now sign in to your Pharmacy Dashboard at: ${loginUrl}\n\nThank you,\nPharmaLink Team`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #059669; margin-top: 0;">Pharmacy Application Approved!</h2>
        <p style="color: #334155;">Hello <strong>${ownerName}</strong>,</p>
        <p style="color: #334155;">
          Congratulations! Your pharmacy <strong>${pharmacyName}</strong> has been reviewed and approved by the PharmaLink Super Admin.
        </p>
        <p style="color: #334155;">
          You can now log in to your Pharmacy Dashboard to configure your store profile, map location, delivery slabs, and medicines.
        </p>
        <div style="margin: 24px 0; text-align: center;">
          <a href="${loginUrl}" style="display: inline-block; background-color: #059669; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold;">
            Open Pharmacy Login
          </a>
        </div>
        <p style="color: #64748b; font-size: 12px;">If the button doesn't work, copy and paste this link: ${loginUrl}</p>
      </div>
    `,
  });

  console.log(`[Mailer] Pharmacy approval email sent to ${to} (${pharmacyName}).`);
  return { deliveredVia: "smtp" };
}
