import { NextFunction, Request, Response, Router } from "express";
import { sendSuccess } from "../../utils/apiResponse";
import { WebsiteContentModel } from "./websiteContent.model";

const contentRouter = Router();

contentRouter.get(
  "/public",
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const existing = await WebsiteContentModel.findOne({
        key: "default",
      }).lean();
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
