// Multer in-memory upload middleware with MIME type and file size validation for pharmacy assets.
import multer from "multer";
import { AppError } from "../utils/AppError";

// Allowed MIME types for store logos and image uploads
const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

// Pharmacy licence documents may be images or PDFs
const LICENCE_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  "application/pdf",
]);

// Upload handler for pharmacy logos (memory buffer, max 5 MB, images only)
export const uploadPharmacyLogo = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
  },
  fileFilter: (_req, file, cb) => {
    if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(
        new AppError(
          "Logo must be a JPG, JPEG, PNG, or WEBP image.",
          400
        ) as unknown as Error
      );
      return;
    }
    cb(null, true);
  },
});

// Upload handler for pharmacy licence documents (memory buffer, max 10 MB, images or PDF)
export const uploadPharmacyLicence = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter: (_req, file, cb) => {
    if (!LICENCE_MIME_TYPES.has(file.mimetype)) {
      cb(
        new AppError(
          "Licence must be a JPG, JPEG, PNG, WEBP image or a PDF file.",
          400
        ) as unknown as Error
      );
      return;
    }
    cb(null, true);
  },
});
