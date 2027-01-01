/**
 * Notification Routes
 *
 * Exposes authenticated endpoints for fetching a user's notification feed
 * and marking individual or all notifications as read.
 */
import { NextFunction, Request, Response, Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { sendSuccess } from "../../utils/apiResponse";
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notification.service";

const notificationRouter = Router();

// All notification endpoints require an authenticated user session
notificationRouter.use(authenticate);

// Fetch recent notifications and unread badge count for the current user
notificationRouter.get(
  "/",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await listMyNotifications(req.user!.id);
      sendSuccess(res, data, "Notifications fetched.");
    } catch (error) {
      next(error);
    }
  }
);

// Mark every unread notification for the current user as read
notificationRouter.patch(
  "/read-all",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await markAllNotificationsRead(req.user!.id);
      sendSuccess(res, null, "All notifications marked as read.");
    } catch (error) {
      next(error);
    }
  }
);

// Mark a single notification as read (scoped to the authenticated recipient)
notificationRouter.patch(
  "/:id/read",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const notification = await markNotificationRead(
        req.user!.id,
        String(req.params.id)
      );
      sendSuccess(res, { notification }, "Notification marked as read.");
    } catch (error) {
      next(error);
    }
  }
);

export { notificationRouter };
