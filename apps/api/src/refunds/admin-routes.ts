import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { requireAuth, requirePermission } from "../auth/middleware";
import { HttpError } from "../errors";
import { isUuid } from "../ids";
import {
  approveRefundSchema,
  parseAdminRefundQuery,
  rejectRefundSchema,
} from "./schema";
import {
  approveRefund,
  listAdminRefunds,
  rejectRefund,
} from "./service";

export const adminRefundsRouter = Router();

adminRefundsRouter.use(requireAuth, requirePermission("refunds.approve"));

function parseRefundId(param: string | string[] | undefined): string {
  const value = Array.isArray(param) ? param[0] : param;
  if (!value || !isUuid(value)) {
    throw new HttpError(400, "Invalid refund ID");
  }
  return value;
}

adminRefundsRouter.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filters = parseAdminRefundQuery(req.query);
    res.status(200).json(await listAdminRefunds(filters));
  } catch (error) {
    next(error);
  }
});

adminRefundsRouter.post("/:id/approve", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseRefundId(req.params.id);
    const input = approveRefundSchema.parse(req.body ?? {});
    res.status(200).json({ data: await approveRefund(id, input, req.user!) });
  } catch (error) {
    next(error);
  }
});

adminRefundsRouter.post("/:id/reject", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseRefundId(req.params.id);
    const input = rejectRefundSchema.parse(req.body ?? {});
    res.status(200).json({ data: await rejectRefund(id, input, req.user!) });
  } catch (error) {
    next(error);
  }
});
