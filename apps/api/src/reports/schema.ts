import { z } from "zod";

export const reportQuerySchema = z
  .object({
    start_date: z.string().date("start_date must use YYYY-MM-DD"),
    end_date: z.string().date("end_date must use YYYY-MM-DD"),
    room_type_id: z.string().uuid().optional(),
  })
  .superRefine((data, ctx) => {
    const start = Date.parse(`${data.start_date}T00:00:00Z`);
    const end = Date.parse(`${data.end_date}T00:00:00Z`);

    if (Number.isNaN(start) || Number.isNaN(end)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["start_date"],
        message: "start_date and end_date must be valid dates",
      });
      return;
    }

    if (end < start) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["end_date"],
        message: "end_date must be on or after start_date",
      });
      return;
    }

    const days = Math.floor((end - start) / 86_400_000) + 1;
    if (days > 366) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["end_date"],
        message: "Date range cannot exceed 366 days",
      });
    }
  });

export type ReportFilters = z.infer<typeof reportQuerySchema>;

export function parseReportQuery(query: unknown): ReportFilters {
  return reportQuerySchema.parse(query);
}

export function enumerateReportDates(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const end = Date.parse(`${endDate}T00:00:00Z`);

  for (let cursor = Date.parse(`${startDate}T00:00:00Z`); cursor <= end; cursor += 86_400_000) {
    dates.push(new Date(cursor).toISOString().slice(0, 10));
  }

  return dates;
}
