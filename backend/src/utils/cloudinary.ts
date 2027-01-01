// Cloudinary configuration check and streaming buffer upload helper for images/documents.
import { v2 as cloudinary } from "cloudinary";
import { env } from "../config/env";
import { AppError } from "./AppError";

/**
 * Backend utility: is cloudinary configured.
 */
export function isCloudinaryConfigured(): boolean {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME &&
      env.CLOUDINARY_API_KEY &&
      env.CLOUDINARY_API_SECRET
  );
}

export interface UploadedMediaResult {
  url: string;
  publicId: string;
  format: string;
  resourceType: string;
  bytes: number;
}

/**
 * Backend utility: upload buffer to cloudinary. Used in: admin.service.ts, medicine.service.ts, pharmacy.service.ts, pharmacyApplication.controller.ts.
 */
export async function uploadBufferToCloudinary(
  buffer: Buffer,
  options: {
    folder: string;
    resourceType?: "image" | "raw" | "auto";
  }
): Promise<UploadedMediaResult> {
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      "Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in backend/.env.",
      500
    );
  }

  // Apply Cloudinary credentials from validated environment config
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });

  // Stream the in-memory Multer buffer directly to Cloudinary without writing temp files
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder,
        resource_type: options.resourceType ?? "auto",
      },
      (error, result) => {
        if (error || !result) {
          reject(
            new AppError(
              error?.message || "Failed to upload file to Cloudinary.",
              502
            )
          );
          return;
        }

        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format,
          resourceType: result.resource_type,
          bytes: result.bytes,
        });
      }
    );

    stream.end(buffer);
  });
}
