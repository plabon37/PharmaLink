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
  const payload: ApiErrorPayload = {
    success: false,
    message,
    ...(errors ? { errors } : {}),
  };

  return res.status(statusCode).json(payload);
}
