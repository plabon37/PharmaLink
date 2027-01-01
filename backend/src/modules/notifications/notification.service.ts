/**
 * Notification Service
 *
 * Persists notifications in MongoDB and broadcasts real-time updates over
 * Socket.IO rooms (`user:<userId>`), plus provides read-state helpers.
 */
import mongoose from "mongoose";
import { getSocketServer } from "../../realtime/socketServer";
import { AppError } from "../../utils/AppError";
import { UserModel } from "../users/user.model";
import {
  INotification,
  NotificationModel,
  NotificationType,
} from "./notification.model";

/**
 * Backend service: format notification.
 */
function formatNotification(doc: INotification) {
  // Serialize Mongoose document into a client-safe JSON structure
  return {
    id: doc._id.toString(),
    type: doc.type,
    title: doc.title,
    message: doc.message,
    relatedEntityId: doc.relatedEntityId ?? null,
    isRead: doc.isRead,
    readAt: doc.readAt ? doc.readAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
  };
}

/**
 * Backend service: create and emit notification. Used in: order.service.ts.
 */
export async function createAndEmitNotification(params: {
  recipientId: string;
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityId?: string;
}) {
  // Persist the notification first so it survives offline recipients
  const doc = await NotificationModel.create({
    recipientId: new mongoose.Types.ObjectId(params.recipientId),
    type: params.type,
    title: params.title,
    message: params.message,
    relatedEntityId: params.relatedEntityId,
    isRead: false,
  });

  // Push real-time notification event to the recipient's active socket room
  const formatted = formatNotification(doc);
  const io = getSocketServer();
  if (io) {
    io.to(`user:${params.recipientId}`).emit("notification:new", formatted);
  }
  return formatted;
}

/**
 * Backend service: notify super admins. Used in: pharmacyApplication.service.ts.
 */
export async function notifySuperAdmins(params: {
  type: NotificationType;
  title: string;
  message: string;
  relatedEntityId?: string;
}) {
  // Fan out the notification to every active Super Admin account
  const admins = await UserModel.find({
    role: "super_admin",
    accountStatus: "active",
  })
    .select("_id")
    .lean();

  await Promise.all(
    admins.map((admin) =>
      createAndEmitNotification({
        recipientId: admin._id.toString(),
        ...params,
      })
    )
  );
}

/**
 * Backend service: list my notifications. Used in: notification.routes.ts, NotificationBell.tsx, notificationApi.ts.
 */
export async function listMyNotifications(userId: string) {
  // Fetch the 30 most recent items alongside the total unread badge count
  const [items, unreadCount] = await Promise.all([
    NotificationModel.find({ recipientId: userId })
      .sort({ createdAt: -1 })
      .limit(30),
    NotificationModel.countDocuments({ recipientId: userId, isRead: false }),
  ]);

  return {
    items: items.map(formatNotification),
    unreadCount,
  };
}

/**
 * Backend service: mark notification read. Used in: notification.routes.ts, NotificationBell.tsx, notificationApi.ts.
 */
export async function markNotificationRead(
  userId: string,
  notificationId: string
) {
  if (!mongoose.Types.ObjectId.isValid(notificationId)) {
    throw new AppError("Invalid notification ID.", 400);
  }

  // Scope update by both notification ID and recipientId to prevent unauthorized access
  const doc = await NotificationModel.findOneAndUpdate(
    { _id: notificationId, recipientId: userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );

  if (!doc) {
    throw new AppError("Notification not found.", 404);
  }

  return formatNotification(doc);
}

/**
 * Backend service: mark all notifications read. Used in: notification.routes.ts, NotificationBell.tsx, notificationApi.ts.
 */
export async function markAllNotificationsRead(userId: string) {
  // Bulk-mark all unread notifications belonging to the user
  await NotificationModel.updateMany(
    { recipientId: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { updated: true };
}
