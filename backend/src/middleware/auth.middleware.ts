import { NextFunction, Request, Response } from "express";
import { UserModel, UserRole } from "../modules/users/user.model";
import { AppError } from "../utils/AppError";
import { AUTH_COOKIE_NAME, verifySessionToken } from "../utils/jwt";

export interface AuthenticatedUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  mobile?: string;
  accountStatus: "active" | "pending" | "suspended";
}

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
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw new AppError("Authentication required. Please log in.", 401);
    }

    let decoded;
    try {
      decoded = verifySessionToken(token);
    } catch {
      throw new AppError("Session expired or invalid. Please log in again.", 401);
    }

    const user = await UserModel.findById(decoded.sub).lean();
    if (!user) {
      throw new AppError("Account not found. Please log in again.", 401);
    }

    if (user.accountStatus === "suspended") {
      throw new AppError(
        "Your account has been suspended. Please contact support.",
        403
      );
    }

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
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
    if (!token) {
      next();
      return;
    }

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
