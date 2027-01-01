/**
 * Browser-session lifecycle utilities used by BrowserSessionGuard and apiRequest.
 * Distinguishes normal page reloads and sibling tabs from a fresh browser launch
 * after closing all tabs so lingering HTTP-only cookies are cleared appropriately.
 */
export const SESSION_STORAGE_KEY = "pharmalink_browser_session";
export const LAST_UNLOAD_KEY = "pharmalink_last_unload_at";
export const SESSION_CHANNEL_NAME = "pharmalink_session_channel";
export const RESTORE_MAX_GAP_MS = 15_000;

// Holds the in-flight initial session check promise so API calls wait until it settles
let sessionCheckPromise: Promise<void> | null = null;

/**
 * Registers the active browser-session verification promise so API requests wait for it.
 */
export function setSessionCheckPromise(promise: Promise<void>): void {
  sessionCheckPromise = promise;
}

/**
 * Waits for the initial browser-session verification to finish before issuing API calls.
 */
export async function waitForBrowserSessionCheck(): Promise<void> {
  if (sessionCheckPromise) {
    await sessionCheckPromise;
  }
}

// ---------------------------------------------------------------------------
// Cross-Tab BroadcastChannel Messaging
// ---------------------------------------------------------------------------

export type SessionChannelMessage =
  | { type: "PING_SESSION" }
  | { type: "SESSION_ALIVE" }
  | { type: "SESSION_STARTED" }
  | { type: "SESSION_ENDED" };

/**
 * Sends a one-off session state message to other open tabs via BroadcastChannel.
 */
function postChannelMessage(message: SessionChannelMessage): void {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return;
  }
  try {
    const channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
    channel.postMessage(message);
    channel.close();
  } catch {
    // Ignore BroadcastChannel errors
  }
}

// ---------------------------------------------------------------------------
// Tab Session State & Unload Tracking
// ---------------------------------------------------------------------------

/**
 * Marks the current browser tab/session as having an active authenticated session.
 */
export function markBrowserSessionActive(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(SESSION_STORAGE_KEY, "active");
    localStorage.removeItem(LAST_UNLOAD_KEY);
  } catch {
    // Ignore storage errors
  }
  postChannelMessage({ type: "SESSION_STARTED" });
}

/**
 * Clears the active browser session marker across the current tab and sibling tabs.
 */
export function clearBrowserSessionActive(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(LAST_UNLOAD_KEY);
  } catch {
    // Ignore storage errors
  }
  postChannelMessage({ type: "SESSION_ENDED" });
}

/**
 * Checks whether this tab currently has an active session marker.
 */
export function isTabSessionActive(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(SESSION_STORAGE_KEY) === "active";
  } catch {
    return false;
  }
}

/**
 * Records the timestamp when a tab unloads so restored browser sessions can be detected.
 */
export function recordPageUnload(): void {
  if (typeof window === "undefined") return;
  try {
    if (sessionStorage.getItem(SESSION_STORAGE_KEY) === "active") {
      localStorage.setItem(LAST_UNLOAD_KEY, String(Date.now()));
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Checks whether the gap since the last unload exceeds the threshold for a normal page refresh.
 */
export function wasRestoredAfterClose(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(LAST_UNLOAD_KEY);
    if (!raw) return false;
    const elapsed = Date.now() - Number(raw);
    return Number.isFinite(elapsed) && elapsed > RESTORE_MAX_GAP_MS;
  } catch {
    return false;
  }
}

/**
 * Clears the last-unload timestamp once a refresh has been verified.
 */
export function clearLastUnload(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LAST_UNLOAD_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Pings sibling tabs over BroadcastChannel to see if another tab still holds an active session.
 */
export function checkOtherTabAlive(timeoutMs = 150): Promise<boolean> {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    let settled = false;
    let channel: BroadcastChannel | null = null;

    // Resolve once and ensure the temporary channel is always closed
    const finish = (alive: boolean) => {
      if (settled) return;
      settled = true;
      try {
        channel?.close();
      } catch {
        // Ignore close errors
      }
      resolve(alive);
    };

    try {
      channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<SessionChannelMessage>) => {
        if (event.data?.type === "SESSION_ALIVE" || event.data?.type === "SESSION_STARTED") {
          finish(true);
        }
      };
      channel.postMessage({ type: "PING_SESSION" } satisfies SessionChannelMessage);
      // Assume no sibling tab is active if no response arrives within timeoutMs
      window.setTimeout(() => finish(false), timeoutMs);
    } catch {
      finish(false);
    }
  });
}
