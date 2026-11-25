import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import { requireAuth, requirePermission } from "../auth/middleware";
import { parseReportQuery } from "./schema";
import { getOccupancyReport, getRevenueReport } from "./service";

export const reportsRouter = Router();

reportsRouter.use(requireAuth);

reportsRouter.get(
  "/occupancy",
  requirePermission("reports.occupancy.view"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filters = parseReportQuery(req.query);
      res.status(200).json({ data: await getOccupancyReport(filters) });
    } catch (error) {
      next(error);
    }
  },
);

reportsRouter.get(
  "/revenue",
  requirePermission("reports.revenue.view"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const filters = parseReportQuery(req.query);
      res.status(200).json({ data: await getRevenueReport(filters) });
    } catch (error) {
      next(error);
    }
  },
);
