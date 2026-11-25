import { z } from "zod";
import { REFUND_STATUSES } from "../shared/domain/statuses";

export const createRefundSchema = z
  .object({
    reservation_id: z.number().int().positive("reservation_id must be a positive integer"),
    reason: z.string().trim().min(1, "reason cannot be empty").max(500, "reason cannot exceed 500 characters").optional(),
  })
  .strict();

export const adminRefundQuerySchema = z
  .object({
    status: z.enum(REFUND_STATUSES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    start_date: z.string().date().optional(),
    end_date: z.string().date().optional(),
    reservation_id: z.coerce.number().int().positive().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.start_date && data.end_date && data.end_date < data.start_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["end_date"],
        message: "end_date must be on or after start_date",
      });
    }
  });

export const approveRefundSchema = z
  .object({
    note: z.string().trim().max(500, "note cannot exceed 500 characters").optional(),
  })
  .strict();

export const rejectRefundSchema = z
  .object({
    reason: z.string().trim().min(1, "reason is required").max(500, "reason cannot exceed 500 characters"),
  })
  .strict();

export type CreateRefundInput = z.infer<typeof createRefundSchema>;
export type AdminRefundFilters = z.infer<typeof adminRefundQuerySchema>;
export type ApproveRefundInput = z.infer<typeof approveRefundSchema>;
export type RejectRefundInput = z.infer<typeof rejectRefundSchema>;

export function parseAdminRefundQuery(query: unknown): AdminRefundFilters {
  return adminRefundQuerySchema.parse(query);
}
