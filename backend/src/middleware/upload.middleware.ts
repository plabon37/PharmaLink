import multer from "multer";
import { AppError } from "../utils/AppError";

const IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const LICENCE_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  "application/pdf",
]);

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
