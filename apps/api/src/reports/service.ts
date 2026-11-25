import { ReportService } from "./application/use-cases";
import type { ReportFilters } from "./schema";
import { LibsqlReportRepository } from "./infrastructure/report-repository";

const service = new ReportService(new LibsqlReportRepository());

export function getOccupancyReport(filters: ReportFilters) {
  return service.getOccupancyReport(filters);
}

export function getRevenueReport(filters: ReportFilters) {
  return service.getRevenueReport(filters);
}
