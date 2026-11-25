import { IconEye, IconEyeOff } from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { InsetCard } from "@/components/inset-card";
import { ENTRY_REVEAL_CLASS, formatDate } from "@/lib/utils";
import { RatingStars } from "./rating-stars";
import type { AdminReview } from "../types";

export function AdminReviewCard({
  review,
  isPending,
  index = 0,
  onToggle,
}: {
  review: AdminReview;
  isPending: boolean;
  index?: number;
  onToggle: (review: AdminReview) => void;
}) {
  const guestName = review.guest?.name ?? "Tamu";
  const actionLabel = review.hidden ? "Tampilkan" : "Sembunyikan";

  return (
    <InsetCard
      as="li"
      className={ENTRY_REVEAL_CLASS}
      style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
      innerClassName="p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate font-medium">{guestName}</p>
            {review.hidden && <Badge variant="secondary">Disembunyikan</Badge>}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>{review.room_type?.name ?? "Tipe kamar tidak tersedia"}</span>
            <span aria-hidden="true">·</span>
            <span>Pesanan #{review.reservation_id}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDate(review.created_at, "dd MMM yyyy, HH:mm")}</span>
          </div>

          <RatingStars value={review.rating} />

          <p className="max-w-2xl text-sm leading-6 whitespace-pre-line">
            {review.comment?.trim() ? (
              review.comment
            ) : (
              <span className="text-muted-foreground">Tanpa komentar.</span>
            )}
          </p>
        </div>

        <Button
          variant={review.hidden ? "default" : "outline"}
          className="h-11 w-full shrink-0 rounded-full px-4 sm:w-auto"
          onClick={() => onToggle(review)}
          disabled={isPending}
          aria-label={`${actionLabel} ulasan oleh ${guestName}`}
        >
          {isPending ? (
            <Spinner />
          ) : review.hidden ? (
            <IconEye data-icon="inline-start" stroke={1.5} aria-hidden="true" />
          ) : (
            <IconEyeOff
              data-icon="inline-start"
              stroke={1.5}
              aria-hidden="true"
            />
          )}
          {actionLabel}
        </Button>
      </div>
    </InsetCard>
  );
}
