// Standardized JSON response envelopes and helpers for all API endpoints.
import { Response } from "express";

export interface ApiSuccessPayload<T> {
  success: true;
  message: string;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorPayload {
  success: false;
  message: string;
  errors?: Record<string, string[]>;
}

/**
 * Backend utility: send success. Used in: admin.controller.ts, auth.controller.ts, cart.controller.ts, checkout.controller.ts.
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  message = "Success",
  statusCode = 200,
  meta?: Record<string, unknown>
): Response<ApiSuccessPayload<T>> {
  // Include optional pagination/metadata only when provided
  const payload: ApiSuccessPayload<T> = {
    success: true,
    message,
    data,
    ...(meta ? { meta } : {}),
  };

  return res.status(statusCode).json(payload);
}

/**
 * Backend utility: send error. Used in: errorHandler.ts.
 */
export function sendError(
  res: Response,
  message = "Something went wrong",
  statusCode = 500,
  errors?: Record<string, string[]>
): Response<ApiErrorPayload> {
  // Include optional field-level validation error map when provided
  const payload: ApiErrorPayload = {
    success: false,
    message,
    ...(errors ? { errors } : {}),
  };

  return res.status(statusCode).json(payload);
}
