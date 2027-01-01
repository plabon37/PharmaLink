/**
 * Core HTTP API client wrapper for the PharmaLink frontend.
 * Handles base URL resolution, JSON/FormData headers, cookie credentials,
 * standardized error parsing, and browser session lifecycle signaling.
 */
import {
  clearBrowserSessionActive,
  markBrowserSessionActive,
  waitForBrowserSessionCheck,
} from "./browserSession";
import { clientEnv } from "./env";

// Endpoints that establish an authenticated session upon success
const SESSION_START_PATHS = new Set([
  "/auth/admin/otp/verify",
  "/auth/customer/register",
  "/auth/customer/login",
  "/auth/pharmacy/login",
]);

// ---------------------------------------------------------------------------
// Response & Error Types
// ---------------------------------------------------------------------------

export interface ApiSuccessResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: Record<string, string[]>;
}

/**
 * Typed client error thrown when the backend returns a non-OK HTTP status
 * or a payload with `success: false`.
 */
export class ApiClientError extends Error {
  public readonly status: number;
  public readonly errors?: Record<string, string[]>;

  constructor(
    message: string,
    status: number,
    errors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.errors = errors;
  }
}

/**
 * Frontend API / client helper: api request. Used in: page.tsx, HealthStatusCard.tsx, adminApi.ts, authApi.ts.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  skipSessionWait = false
): Promise<ApiSuccessResponse<T>> {
  // Wait for initial BrowserSessionGuard check so stale cookies are cleared before protected requests
  if (!skipSessionWait) {
    await waitForBrowserSessionCheck();
  }
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${clientEnv.apiUrl}${normalizedPath}`;

  // Default to JSON content type unless sending multipart FormData
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
    cache: "no-store",
  });

  // Safely parse JSON response; fall back to null if body is empty or non-JSON
  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<T>
    | ApiErrorResponse
    | null;

  if (!response.ok || !payload || !payload.success) {
    const message =
      payload && "message" in payload
        ? payload.message
        : `Request failed with status ${response.status}`;
    const errors =
      payload && "errors" in payload ? payload.errors : undefined;
    throw new ApiClientError(message, response.status, errors);
  }

  // Sync per-tab and cross-tab session markers after login/logout actions
  if (SESSION_START_PATHS.has(normalizedPath)) {
    markBrowserSessionActive();
  } else if (normalizedPath === "/auth/logout") {
    clearBrowserSessionActive();
  }

  return payload;
}
