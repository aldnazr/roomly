import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { reportKeys } from "@/features/reports/use-report";
import { refundApi } from "./refund-api";
import type { AdminRefundFilters, CreateRefundPayload } from "./types";

export const refundKeys = {
  all: ["refunds"] as const,
  mine: () => [...refundKeys.all, "mine"] as const,
  admin: (filters: AdminRefundFilters) =>
    [...refundKeys.all, "admin", filters] as const,
};

export function useMyRefunds({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: refundKeys.mine(),
    queryFn: refundApi.mine,
    enabled,
  });
}

export function useAdminRefunds(
  filters: AdminRefundFilters,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: refundKeys.admin(filters),
    queryFn: () => refundApi.admin(filters),
    enabled,
  });
}

export function useCreateRefund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateRefundPayload) => refundApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: refundKeys.mine() });
    },
  });
}

export function useReviewRefund() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      mode,
      text,
    }: {
      id: string;
      mode: "approve" | "reject";
      text?: string;
    }) =>
      mode === "approve"
        ? refundApi.approve(id, text?.trim() || undefined)
        : refundApi.reject(id, text?.trim() ?? ""),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: refundKeys.all });
      queryClient.invalidateQueries({ queryKey: reportKeys.all });
    },
  });
}
