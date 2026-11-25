import { axiosInstance } from "@/lib/api/axios-instance";
import { API_ENDPOINTS } from "@/lib/api/api-endpoints";
import type {
  AdminRefundFilters,
  AdminRefundResponse,
  CreateRefundPayload,
  Refund,
  RefundListResponse,
} from "./types";

function toParams(
  filters: AdminRefundFilters,
): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  ) as Record<string, string | number>;
}

export const refundApi = {
  mine: async () =>
    (await axiosInstance.get<RefundListResponse>(API_ENDPOINTS.refund.mine))
      .data,
  create: async (payload: CreateRefundPayload) =>
    (
      await axiosInstance.post<{ data: Refund }>(
        API_ENDPOINTS.refund.mine,
        payload,
      )
    ).data,
  admin: async (filters: AdminRefundFilters) =>
    (
      await axiosInstance.get<AdminRefundResponse>(API_ENDPOINTS.refund.admin, {
        params: toParams(filters),
      })
    ).data,
  approve: async (id: string, note?: string) =>
    (
      await axiosInstance.post(
        API_ENDPOINTS.refund.approve(id),
        note ? { note } : undefined,
      )
    ).data,
  reject: async (id: string, reason: string) =>
    (await axiosInstance.post(API_ENDPOINTS.refund.reject(id), { reason }))
      .data,
};
