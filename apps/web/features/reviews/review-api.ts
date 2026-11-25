import { axiosInstance } from "@/lib/api/axios-instance";
import { API_ENDPOINTS } from "@/lib/api/api-endpoints";
import type {
  AdminReviewFilters,
  AdminReviewResponse,
  CreateReviewPayload,
  ReviewResponse,
} from "./types";

function toParams(
  filters: AdminReviewFilters,
): Record<string, string | number | boolean> {
  return Object.fromEntries(
    Object.entries(filters).filter(
      ([, value]) => value !== undefined && value !== null && value !== "",
    ),
  ) as Record<string, string | number | boolean>;
}

export const reviewApi = {
  create: async (payload: CreateReviewPayload) =>
    (
      await axiosInstance.post<ReviewResponse>(
        API_ENDPOINTS.review.create,
        payload,
      )
    ).data,
  admin: async (filters: AdminReviewFilters) =>
    (
      await axiosInstance.get<AdminReviewResponse>(API_ENDPOINTS.review.admin, {
        params: toParams(filters),
      })
    ).data,
  moderate: async (id: number, hidden: boolean) =>
    (await axiosInstance.patch(API_ENDPOINTS.review.moderate(id), { hidden }))
      .data,
};
