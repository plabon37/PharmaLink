/**
 * Root-level client guard that synchronizes authenticated browser sessions across
 * open tabs and invalidates leftover cookies if the browser was closed and reopened.
 */
"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { AuthUser } from "@/lib/authApi";
import {
  SESSION_CHANNEL_NAME,
  SESSION_STORAGE_KEY,
  SessionChannelMessage,
  checkOtherTabAlive,
  clearBrowserSessionActive,
  clearLastUnload,
  isTabSessionActive,
  markBrowserSessionActive,
  recordPageUnload,
  setSessionCheckPromise,
  wasRestoredAfterClose,
} from "@/lib/browserSession";

// Public auth routes that do not require an active session
const ADMIN_PUBLIC_PATHS = new Set([
  "/admin/login",
  "/admin/verify-otp",
  "/admin/forgot-password",
  "/admin/reset-password",
]);

const PHARMACY_PUBLIC_PATHS = new Set([
  "/pharmacy/login",
  "/pharmacy/register",
  "/pharmacy/forgot-password",
  "/pharmacy/status",
]);

const CUSTOMER_PROTECTED_PREFIXES = [
  "/account",
  "/orders",
  "/prescriptions",
  "/checkout",
  "/notifications",
];

/**
 * Resolves the appropriate login URL when an unauthenticated user lands on a protected route.
 */
function getLoginRedirectForProtectedPath(pathname: string): string | null {
  if (pathname === "/admin" || (pathname.startsWith("/admin/") && !ADMIN_PUBLIC_PATHS.has(pathname))) {
    return "/admin/login";
  }
  if (pathname.startsWith("/pharmacy/") && !PHARMACY_PUBLIC_PATHS.has(pathname)) {
    return "/pharmacy/login";
  }
  if (
    CUSTOMER_PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return `/login?redirect=${encodeURIComponent(pathname)}`;
  }
  return null;
}

/**
 * Ensures any leftover auth cookie is cleared when the browser was closed and reopened,
 * while preserving sessions across page refreshes and sibling tabs.
 */
export function BrowserSessionGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();

  // Listen for cross-tab session events and record page unload timestamps
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
        channel.onmessage = (event: MessageEvent<SessionChannelMessage>) => {
          const msg = event.data;
          if (!msg) return;
          if (msg.type === "PING_SESSION" && isTabSessionActive()) {
            channel?.postMessage({ type: "SESSION_ALIVE" } satisfies SessionChannelMessage);
          } else if (msg.type === "SESSION_STARTED") {
            try {
              sessionStorage.setItem(SESSION_STORAGE_KEY, "active");
            } catch {
              // Ignore storage errors
            }
          } else if (msg.type === "SESSION_ENDED") {
            try {
              sessionStorage.removeItem(SESSION_STORAGE_KEY);
            } catch {
              // Ignore storage errors
            }
          }
        };
      } catch {
        // Ignore BroadcastChannel errors
      }
    }

    const handlePageHide = () => {
      recordPageUnload();
    };
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      try {
        channel?.close();
      } catch {
        // Ignore close errors
      }
    };
  }, []);

  // Verify whether this tab is part of an ongoing session or a fresh browser launch
  useEffect(() => {
    let active = true;

    async function verifyBrowserSession() {
      const hasTabSession = isTabSessionActive();

      // Normal page refresh within the threshold keeps the existing session
      if (hasTabSession && !wasRestoredAfterClose()) {
        clearLastUnload();
        return;
      }

      // New tabs inherit session validity if another open tab confirms it is alive
      const otherTabAlive = await checkOtherTabAlive(150);
      if (!active) return;

      if (otherTabAlive) {
        markBrowserSessionActive();
        return;
      }

      // No active browser session in this tab or any sibling tab:
      // if a leftover cookie is still present, force-logout on the server.
      try {
        await apiRequest<{ user: AuthUser }>("/auth/me", { method: "GET" }, true);
        await apiRequest<null>("/auth/logout", { method: "POST" }, true).catch(
          () => null
        );
        clearBrowserSessionActive();
        const currentPath = window.location.pathname;
        const loginRedirect = getLoginRedirectForProtectedPath(currentPath);
        if (loginRedirect && active) {
          router.replace(loginRedirect);
        }
      } catch {
        // Not logged in (or cookie already rejected by server).
        clearBrowserSessionActive();
      }
    }

    const checkPromise = verifyBrowserSession();
    setSessionCheckPromise(checkPromise);

    return () => {
      active = false;
    };
  }, [router]);

  return <>{children}</>;
}
