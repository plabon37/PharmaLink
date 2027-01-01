// Fallback middleware for unmatched API routes.
import { NextFunction, Request, Response } from "express";
import { AppError } from "../utils/AppError";

/**
 * Backend helper: not found handler. Used in: app.ts.
 */
export function notFoundHandler(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  // Forward a 404 AppError to the centralized errorHandler
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}
