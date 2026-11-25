import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { requireAuth, requirePermission } from "../auth/middleware";
import { HttpError } from "../errors";
import { parseAdminReviewQuery, updateReviewSchema } from "./schema";
import { listAdminReviews, updateReviewHidden } from "./service";

export const adminReviewsRouter = Router();

adminReviewsRouter.use(requireAuth, requirePermission("reviews.moderate"));

function parseReviewId(param: string | string[] | undefined): number {
  const value = Array.isArray(param) ? param[0] : param;
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, "Invalid review ID");
  }
  return id;
}

adminReviewsRouter.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filters = parseAdminReviewQuery(req.query);
    res.status(200).json(await listAdminReviews(filters));
  } catch (error) {
    next(error);
  }
});

adminReviewsRouter.patch("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseReviewId(req.params.id);
    const input = updateReviewSchema.parse(req.body ?? {});
    res.status(200).json({ data: await updateReviewHidden(id, input.hidden) });
  } catch (error) {
    next(error);
  }
});
