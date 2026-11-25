import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { reviewApi } from "./review-api";
import type { AdminReviewFilters, CreateReviewPayload } from "./types";

export const reviewKeys = {
  all: ["reviews"] as const,
  admin: (filters: AdminReviewFilters) =>
    [...reviewKeys.all, "admin", filters] as const,
};

export function useAdminReviews(
  filters: AdminReviewFilters,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: reviewKeys.admin(filters),
    queryFn: () => reviewApi.admin(filters),
    enabled,
  });
}

export function useCreateReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateReviewPayload) => reviewApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}

export function useModerateReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, hidden }: { id: number; hidden: boolean }) =>
      reviewApi.moderate(id, hidden),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: reviewKeys.all });
    },
  });
}
