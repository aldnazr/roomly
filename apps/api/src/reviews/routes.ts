import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { requireAuth } from "../auth/middleware";
import { createReviewSchema } from "./schema";
import { createReview } from "./service";

export const reviewsRouter = Router();

reviewsRouter.use(requireAuth);

reviewsRouter.post("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createReviewSchema.parse(req.body ?? {});
    res.status(201).json({ data: await createReview(input, req.user!) });
  } catch (error) {
    next(error);
  }
});
