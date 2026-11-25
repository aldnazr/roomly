import { axiosInstance } from "@/lib/api/axios-instance";
import { API_ENDPOINTS } from "@/lib/api/api-endpoints";
import type {
  OccupancyReportResponse,
  ReportFilters,
  RevenueReportResponse,
} from "./types";

function toParams(filters: ReportFilters): Record<string, string> {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== "",
    ),
  ) as Record<string, string>;
}

export const reportApi = {
  occupancy: async (filters: ReportFilters) =>
    (
      await axiosInstance.get<OccupancyReportResponse>(
        API_ENDPOINTS.report.occupancy,
        { params: toParams(filters) },
      )
    ).data,
  revenue: async (filters: ReportFilters) =>
    (
      await axiosInstance.get<RevenueReportResponse>(
        API_ENDPOINTS.report.revenue,
        { params: toParams(filters) },
      )
    ).data,
};
