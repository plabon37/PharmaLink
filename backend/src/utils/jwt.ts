import { Response } from "express";
import jwt, { SignOptions } from "jsonwebtoken";
import { env } from "../config/env";
import { UserRole } from "../modules/users/user.model";

export const AUTH_COOKIE_NAME = "pharmalink_token";

export interface SessionTokenPayload {
  sub: string;
  role: UserRole;
  type: "session";
}

export interface ChallengeTokenPayload {
  sub: string;
  challengeId: string;
  purpose: "admin_login" | "admin_password_reset";
  type: "otp_challenge";
}

/**
 * Backend utility: sign session token. Used in: auth.service.ts.
 */
export function signSessionToken(userId: string, role: UserRole): string {
  const payload: SessionTokenPayload = {
    sub: userId,
    role,
    type: "session",
  };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  });
}

/**
 * Backend utility: verify session token. Used in: auth.middleware.ts, socketServer.ts.
 */
export function verifySessionToken(token: string): SessionTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET) as SessionTokenPayload;
  if (decoded.type !== "session") {
    throw new Error("Invalid session token type");
  }
  return decoded;
}

/**
 * Backend utility: sign challenge token. Used in: auth.service.ts.
 */
export function signChallengeToken(
  userId: string,
  challengeId: string,
  purpose: "admin_login" | "admin_password_reset"
): string {
  const payload: ChallengeTokenPayload = {
    sub: userId,
    challengeId,
    purpose,
    type: "otp_challenge",
  };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "10m" });
}

/**
 * Backend utility: verify challenge token. Used in: auth.service.ts.
 */
export function verifyChallengeToken(token: string): ChallengeTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET) as ChallengeTokenPayload;
  if (decoded.type !== "otp_challenge") {
    throw new Error("Invalid challenge token type");
  }
  return decoded;
}

/**
 * Backend utility: set auth cookie. Used in: auth.controller.ts.
 */
export function setAuthCookie(res: Response, token: string): void {
  const isProd = env.NODE_ENV === "production";
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

/**
 * Backend utility: clear auth cookie. Used in: auth.controller.ts.
 */
export function clearAuthCookie(res: Response): void {
  const isProd = env.NODE_ENV === "production";
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
}
