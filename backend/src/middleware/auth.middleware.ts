// Authentication and role-based authorization middleware using HTTP-only JWT session cookies.
import { NextFunction, Request, Response } from "express";
import { UserModel, UserRole } from "../modules/users/user.model";
import { AppError } from "../utils/AppError";
import { AUTH_COOKIE_NAME, clearAuthCookie, verifySessionToken } from "../utils/jwt";

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  mobile?: string;
  accountStatus: "active" | "pending" | "suspended";
}

// Augment Express Request to expose the authenticated user attached by middleware
declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Express middleware: authenticate. Used in: admin.routes.ts, auth.routes.ts, checkout.routes.ts, customer.routes.ts.
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Extract session JWT from HTTP-only cookie
    const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw new AppError("Authentication required. Please log in.", 401);
    }

    // Verify token signature, expiration, and session version; clear cookie if invalid
    let decoded;
    try {
      decoded = verifySessionToken(token);
    } catch {
      clearAuthCookie(res);
      throw new AppError("Session expired or invalid. Please log in again.", 401);
    }

    // Re-load user from DB so status changes or deletions take effect immediately
    const user = await UserModel.findById(decoded.sub).lean();
    if (!user) {
      clearAuthCookie(res);
      throw new AppError("Account not found. Please log in again.", 401);
    }

    if (user.accountStatus === "suspended") {
      throw new AppError(
        "Your account has been suspended. Please contact support.",
        403
      );
    }

    // Attach sanitized user snapshot to request for downstream controllers
    req.user = {
      id: user._id.toString(),
      role: user.role,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      accountStatus: user.accountStatus,
    };

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Express middleware: optional authenticate. Used in: cart.routes.ts.
 */
export async function optionalAuthenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
  try {
    // Proceed as guest when no auth cookie is present
    if (!token) {
      next();
      return;
    }

    // Populate req.user if token and active account are valid
    const decoded = verifySessionToken(token);
    const user = await UserModel.findById(decoded.sub).lean();
    if (user && user.accountStatus !== "suspended") {
      req.user = {
        id: user._id.toString(),
        role: user.role,
        name: user.name,
        email: user.email,
        mobile: user.mobile,
        accountStatus: user.accountStatus,
      };
    }
  } catch {
    if (token) {
      clearAuthCookie(res);
    }
    // Ignore invalid/expired cookie for optional auth
  }
  next();
}

/**
 * Express middleware: authorize roles. Used in: admin.routes.ts, checkout.routes.ts, customer.routes.ts, order.routes.ts.
 */
export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError("Authentication required.", 401));
      return;
    }

    // Reject authenticated users whose role is not in the route's allowlist
    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          "You do not have permission to access this resource.",
          403
        )
      );
      return;
    }

    next();
  };
}
