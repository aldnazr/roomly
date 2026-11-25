import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { requireAuth } from "../auth/middleware";
import { HttpError } from "../errors";
import { isUuid } from "../ids";
import { createRefundSchema } from "./schema";
import { createRefund, getRefund, listRefunds } from "./service";

export const refundsRouter = Router();

refundsRouter.use(requireAuth);

function parseRefundId(param: string | string[] | undefined): string {
  const value = Array.isArray(param) ? param[0] : param;
  if (!value || !isUuid(value)) {
    throw new HttpError(400, "Invalid refund ID");
  }
  return value;
}

refundsRouter.post("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const input = createRefundSchema.parse(req.body ?? {});
    res.status(201).json({ data: await createRefund(input, req.user!) });
  } catch (error) {
    next(error);
  }
});

refundsRouter.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.status(200).json({ data: await listRefunds(req.user!) });
  } catch (error) {
    next(error);
  }
});

refundsRouter.get("/:id", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseRefundId(req.params.id);
    res.status(200).json({ data: await getRefund(id, req.user!) });
  } catch (error) {
    next(error);
  }
});
