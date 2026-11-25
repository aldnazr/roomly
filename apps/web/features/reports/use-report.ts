import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { reportApi } from "./report-api";
import type { ReportFilters } from "./types";

export const reportKeys = {
  all: ["reports"] as const,
  occupancy: (filters: ReportFilters) =>
    [...reportKeys.all, "occupancy", filters] as const,
  revenue: (filters: ReportFilters) =>
    [...reportKeys.all, "revenue", filters] as const,
};

export function useOccupancyReport(filters: ReportFilters, enabled = true) {
  return useQuery({
    queryKey: reportKeys.occupancy(filters),
    queryFn: () => reportApi.occupancy(filters),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useRevenueReport(filters: ReportFilters, enabled = true) {
  return useQuery({
    queryKey: reportKeys.revenue(filters),
    queryFn: () => reportApi.revenue(filters),
    enabled,
    placeholderData: keepPreviousData,
  });
}
