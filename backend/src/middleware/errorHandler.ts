// Global Express error-handling middleware normalizing application, upload, Zod, and Mongoose errors into API responses.
import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { ZodError } from "zod";
import { env } from "../config/env";
import { AppError } from "../utils/AppError";
import { sendError } from "../utils/apiResponse";

/**
 * Backend helper: error handler. Used in: app.ts.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response {
  // Operational errors explicitly thrown by services/controllers
  if (err instanceof AppError) {
    return sendError(res, err.message, err.statusCode, err.errors);
  }

  // Multer file upload errors (e.g. file exceeds size limit)
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return sendError(res, "Uploaded file exceeds the maximum allowed size.", 400);
    }
    return sendError(res, err.message, 400);
  }

  // Zod request validation errors grouped by field path
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "body";
      if (!fieldErrors[key]) {
        fieldErrors[key] = [];
      }
      fieldErrors[key].push(issue.message);
    }
    return sendError(res, "Validation failed", 400, fieldErrors);
  }

  // Mongoose schema validation errors mapped per field
  if (err instanceof mongoose.Error.ValidationError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const [field, validationError] of Object.entries(err.errors)) {
      fieldErrors[field] = [validationError.message];
    }
    return sendError(res, "Database validation failed", 400, fieldErrors);
  }

  // Mongoose ObjectId/type cast failures
  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, `Invalid ${err.path} value`, 400);
  }

  // Log full stack/details only outside production to avoid leaking internals
  if (env.NODE_ENV !== "production") {
    console.error("[Error]", err);
  } else {
    console.error("[Error] Unexpected server error");
  }

  return sendError(res, "Internal server error", 500);
}
