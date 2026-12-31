import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_URL: z.string().url().default("http://localhost:3000"),
  MONGODB_URI: z.string().trim().optional().default(""),
  JWT_SECRET: z
    .string()
    .min(16, "JWT_SECRET must be at least 16 characters")
    .default("pharmalink_dev_jwt_secret_change_in_production"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  ADMIN_NAME: z.string().default("PharmaLink Super Admin"),
  ADMIN_EMAIL: z.string().email().default("admin@pharmalink.com"),
  ADMIN_PASSWORD: z.string().min(8).default("Admin@12345"),
  SMTP_HOST: z.string().trim().optional().default(""),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .enum(["true", "false"])
    .optional()
    .default("false")
    .transform((v) => v === "true"),
  SMTP_USER: z.string().trim().optional().default(""),
  SMTP_PASS: z.string().trim().optional().default(""),
  SMTP_FROM: z
    .string()
    .trim()
    .optional()
    .default("PharmaLink <noreply@pharmalink.com>"),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional().default(""),
  CLOUDINARY_API_KEY: z.string().trim().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().trim().optional().default(""),
  GEMINI_API_KEY: z.string().trim().optional().default(""),
  GEMINI_MODEL: z.string().trim().optional().default("gemini-2.5-flash"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Invalid server environment variables:",
    parsed.error.flatten().fieldErrors
  );
  process.exit(1);
}

export const env = parsed.data;
