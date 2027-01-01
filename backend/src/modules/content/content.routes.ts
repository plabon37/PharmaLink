// Public content router serving published storefront copy and branding configuration.
import { NextFunction, Request, Response, Router } from "express";
import { sendSuccess } from "../../utils/apiResponse";
import { WebsiteContentModel } from "./websiteContent.model";

const contentRouter = Router();

// GET /api/v1/content/public — returns published website content, seeding defaults on first access
contentRouter.get(
  "/public",
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await WebsiteContentModel.findOne({
        key: "default",
      }).lean();
      // Lazily create the singleton default content document if the collection is empty
      const published = existing
        ? existing.published
        : (await WebsiteContentModel.create({ key: "default" })).published;
      sendSuccess(
        res,
        { content: published },
        "Published website content fetched."
      );
    } catch (error) {
      next(error);
    }
  }
);

export { contentRouter };
