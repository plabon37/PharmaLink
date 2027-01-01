/**
 * Client-side environment configuration for resolving the backend API base URL.
 */

/**
 * Frontend API / client helper: resolve api url.
 */
function resolveApiUrl(): string {
  if (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    // Use same-origin Next.js rewrite proxy in local dev so HTTP-only cookies persist reliably across refreshes
    return "/api/v1";
  }

  // Strip any trailing slash from the configured public API URL or fall back to relative proxy path
  return (
    process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
    "/api/v1"
  );
}

/**
 * Read-only runtime accessor for resolved client environment values.
 */
export const clientEnv = {
  get apiUrl(): string {
    return resolveApiUrl();
  },
} as const;
