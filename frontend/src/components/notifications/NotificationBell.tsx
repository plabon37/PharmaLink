/**
 * Real-time notification bell button and portal dropdown.
 * Loads initial notifications via REST, listens for live Socket.IO `notification:new`
 * events, marks items read on click, and routes users to the relevant portal screen.
 */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { io } from "socket.io-client";
import {
  NotificationItem,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notificationApi";

/**
 * React UI component: resolve notification href.
 */
function resolveNotificationHref(
  item: NotificationItem,
  pathname: string
): string {
  const idParam = item.relatedEntityId
    ? encodeURIComponent(item.relatedEntityId)
    : "";

  // Map notification type and current portal context to destination route
  switch (item.type) {
    case "new_order":
      return idParam
        ? `/pharmacy/orders?status=pending&orderId=${idParam}`
        : "/pharmacy/orders?status=pending";
    case "low_stock":
    case "medicine_expiry":
      return idParam
        ? `/pharmacy/medicines?medicineId=${idParam}`
        : "/pharmacy/alerts";
    case "new_pharmacy_application":
      return "/admin?tab=pharmacies&status=pending";
    case "subscription_expiring":
    case "subscription_expired":
      return "/pharmacy/dashboard?renew=1";
    case "order_confirmed":
      return pathname.startsWith("/pharmacy")
        ? `/pharmacy/orders?status=confirmed${idParam ? `&orderId=${idParam}` : ""}`
        : `/orders${idParam ? `?orderId=${idParam}` : ""}`;
    case "order_delivered":
      return pathname.startsWith("/pharmacy")
        ? `/pharmacy/orders?status=delivered${idParam ? `&orderId=${idParam}` : ""}`
        : `/orders${idParam ? `?orderId=${idParam}` : ""}`;
    case "order_cancelled":
      return pathname.startsWith("/pharmacy")
        ? `/pharmacy/orders?status=cancelled${idParam ? `&orderId=${idParam}` : ""}`
        : `/orders${idParam ? `?orderId=${idParam}` : ""}`;
    default:
      if (pathname.startsWith("/pharmacy")) return "/pharmacy/dashboard";
      if (pathname.startsWith("/admin")) return "/admin";
      return "/orders";
  }
}

/**
 * React UI component: notification bell. Used in: page.tsx, page.tsx, page.tsx, page.tsx.
 */
export function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname() || "";
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{
    top: number;
    right: number;
  }>({ top: 64, right: 16 });

  // Anchor the portal dropdown directly beneath the bell button
  const updateDropdownPosition = () => {
    if (!buttonRef.current || typeof window === "undefined") return;
    const rect = buttonRef.current.getBoundingClientRect();
    setDropdownPos({
      top: rect.bottom + 8,
      right: Math.max(12, window.innerWidth - rect.right),
    });
  };

  // Reposition dropdown on viewport scroll or resize while open
  useEffect(() => {
    if (!open) return;
    updateDropdownPosition();
    const handleReposition = () => updateDropdownPosition();
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open]);

  // Fetch notification history and connect to real-time Socket.IO stream
  useEffect(() => {
    let active = true;

    listMyNotifications()
      .then((res) => {
        if (!active) return;
        setItems(res.data.items);
        setUnreadCount(res.data.unreadCount);
      })
      .catch(() => {
        // Ignore if unauthenticated
      });

    const socketUrl =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1")
        ? "http://localhost:5000"
        : window.location.origin;

    const socket = io(socketUrl, {
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    socket.on("notification:new", (incoming: NotificationItem) => {
      if (!active) return;
      setItems((prev) => [incoming, ...prev].slice(0, 30));
      setUnreadCount((c) => c + 1);
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, []);

  // Mark clicked notification as read (optimistically in UI) and navigate to its target
  const handleNotificationClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await markNotificationRead(item.id);
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // ignore
      }
    }

    setOpen(false);
    router.push(resolveNotificationHref(item, pathname));
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          updateDropdownPosition();
          setOpen((prev) => !prev);
        }}
        aria-label="Notifications"
        className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white/80 text-slate-700 backdrop-blur-xs hover:bg-white"
      >
        <svg
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Portal-rendered notifications popover */}
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[9998]"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <div
              style={{ top: `${dropdownPos.top}px`, right: `${dropdownPos.right}px` }}
              className="fixed z-[9999] w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-96"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-white px-4 py-3">
                <span className="text-sm font-bold text-slate-900">
                  Notifications ({unreadCount} unread)
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkAllRead()}
                    className="text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto bg-white">
                {items.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-slate-500">
                    No notifications yet.
                  </p>
                ) : (
                  items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handleNotificationClick(item)}
                      className={`block w-full px-4 py-3 text-left transition-colors hover:bg-slate-50 ${
                        item.isRead ? "bg-white" : "bg-emerald-50/60"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {item.title}
                        </span>
                        {!item.isRead && (
                          <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {item.message}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                        <span>{new Date(item.createdAt).toLocaleString()}</span>
                        <span className="font-semibold text-emerald-700">
                          Open →
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
