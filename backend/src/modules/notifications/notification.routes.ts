import { NextFunction, Request, Response, Router } from "express";
import { authenticate } from "../../middleware/auth.middleware";
import { sendSuccess } from "../../utils/apiResponse";
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./notification.service";

const notificationRouter = Router();

notificationRouter.use(authenticate);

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
