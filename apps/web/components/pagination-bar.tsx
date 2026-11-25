import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/utils";

export function PaginationBar({
  page,
  totalPages,
  total,
  onPageChange,
  itemLabel = "baris",
  disabled = false,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
  disabled?: boolean;
}) {
  const safeTotalPages = Math.max(1, totalPages);
  const canGoPrevious = page > 1;
  const canGoNext = page < safeTotalPages;

  return (
    <div className="flex flex-col gap-3 border-t border-border/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground">
        {formatNumber(total)} {itemLabel}
        <span aria-hidden="true"> · </span>
        Halaman {formatNumber(page)} dari {formatNumber(safeTotalPages)}
      </p>
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="h-11 rounded-full px-4"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || !canGoPrevious}
        >
          <IconChevronLeft
            data-icon="inline-start"
            stroke={1.5}
            aria-hidden="true"
          />
          Sebelumnya
        </Button>
        <Button
          variant="outline"
          className="h-11 rounded-full px-4"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || !canGoNext}
        >
          Berikutnya
          <IconChevronRight
            data-icon="inline-end"
            stroke={1.5}
            aria-hidden="true"
          />
        </Button>
      </div>
    </div>
  );
}
