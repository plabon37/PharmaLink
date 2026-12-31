import { apiRequest } from "./api";

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  relatedEntityId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

/**
 * Frontend API / client helper: list my notifications. Used in: notification.routes.ts, notification.service.ts, NotificationBell.tsx.
 */
export function listMyNotifications() {
  return apiRequest<{ items: NotificationItem[]; unreadCount: number }>(
    "/notifications",
    { method: "GET" }
  );
}

/**
 * Frontend API / client helper: mark notification read. Used in: notification.routes.ts, notification.service.ts, NotificationBell.tsx.
 */
export function markNotificationRead(id: string) {
  return apiRequest<{ notification: NotificationItem }>(
    `/notifications/${id}/read`,
    { method: "PATCH" }
  );
}

/**
 * Frontend API / client helper: mark all notifications read. Used in: notification.routes.ts, notification.service.ts, NotificationBell.tsx.
 */
export function markAllNotificationsRead() {
  return apiRequest<null>("/notifications/read-all", {
    method: "PATCH",
  });
}
