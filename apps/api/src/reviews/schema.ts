import { z } from "zod";

export const createReviewSchema = z
  .object({
    reservation_id: z.number().int().positive("reservation_id must be a positive integer"),
    rating: z.number().int().min(1, "rating must be between 1 and 5").max(5, "rating must be between 1 and 5"),
    comment: z.string().trim().min(1, "comment cannot be empty").max(1000, "comment cannot exceed 1000 characters").optional(),
  })
  .strict();

export const adminReviewQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    room_type_id: z.string().uuid().optional(),
    hidden: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    start_date: z.string().date().optional(),
    end_date: z.string().date().optional(),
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

export const updateReviewSchema = z
  .object({
    hidden: z.boolean(),
  })
  .strict();

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type AdminReviewFilters = z.infer<typeof adminReviewQuerySchema>;

export function parseAdminReviewQuery(query: unknown): AdminReviewFilters {
  return adminReviewQuerySchema.parse(query);
}
