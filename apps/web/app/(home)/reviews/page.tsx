"use client";

import { useState } from "react";
import { format } from "date-fns";
import { IconMessageStar } from "@tabler/icons-react";
import { toast } from "sonner";
import { DataEmpty, DataError } from "@/components/data-state";
import {
  DateRangePicker,
  type DateRange,
} from "@/components/date-range-picker";
import { HeroSection } from "@/components/hero-section";
import { InsetCard } from "@/components/inset-card";
import { PaginationBar } from "@/components/pagination-bar";
import { PermissionGuard } from "@/components/permission-guard";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminReviewCard } from "@/features/reviews/components/admin-review-card";
import {
  useAdminReviews,
  useModerateReview,
} from "@/features/reviews/use-review";
import { usePublicRooms } from "@/features/room/use-public-room";
import {
  ENTRY_REVEAL_CLASS,
  formatNumber,
  getApiErrorMessage,
} from "@/lib/utils";
import type { AdminReview, AdminReviewFilters } from "@/features/reviews/types";

const PAGE_SIZE = 20;

const RATING_ITEMS = [
  { label: "Semua rating", value: "all" },
  { label: "5 bintang", value: "5" },
  { label: "4 bintang", value: "4" },
  { label: "3 bintang", value: "3" },
  { label: "2 bintang", value: "2" },
  { label: "1 bintang", value: "1" },
];

const VISIBILITY_ITEMS = [
  { label: "Semua", value: "all" },
  { label: "Tampil", value: "visible" },
  { label: "Disembunyikan", value: "hidden" },
];

type AppliedReviewFilters = {
  rating?: number;
  hidden?: boolean;
  room_type_id?: string;
  start_date?: string;
  end_date?: string;
  page: number;
};

function ReviewListSkeleton() {
  return (
    <div
      className="flex flex-col gap-3"
      aria-busy="true"
      aria-label="Memuat ulasan"
    >
      {Array.from({ length: 3 }).map((_, index) => (
        <div
          key={index}
          className="rounded-[2rem] bg-muted/50 p-1.5 ring-1 ring-foreground/5"
        >
          <div className="flex flex-col gap-3 rounded-[calc(2rem-6px)] bg-card p-4 sm:p-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
            <Skeleton className="h-5 w-28 rounded-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ReviewsContent() {
  const [draftRating, setDraftRating] = useState("all");
  const [draftVisibility, setDraftVisibility] = useState("all");
  const [draftRoomType, setDraftRoomType] = useState("all");
  const [draftRange, setDraftRange] = useState<DateRange | undefined>();
  const [applied, setApplied] = useState<AppliedReviewFilters>({ page: 1 });
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const roomsQuery = usePublicRooms();
  const rooms = roomsQuery.data?.data ?? [];

  const filters: AdminReviewFilters = {
    page: applied.page,
    limit: PAGE_SIZE,
    rating: applied.rating,
    hidden: applied.hidden,
    room_type_id: applied.room_type_id,
    start_date: applied.start_date,
    end_date: applied.end_date,
  };

  const { data, isLoading, isError, refetch, isFetching } =
    useAdminReviews(filters);
  const moderate = useModerateReview();

  const reviews = data?.data ?? [];
  const meta = data?.meta;
  const summary = meta?.summary;

  const roomItems = [
    { label: "Semua tipe kamar", value: "all" },
    ...rooms.map((room) => ({ label: room.name, value: room.id })),
  ];

  const handleApply = () => {
    const hasCompleteRange = Boolean(draftRange?.from && draftRange?.to);
    setApplied({
      rating: draftRating === "all" ? undefined : Number(draftRating),
      hidden:
        draftVisibility === "all" ? undefined : draftVisibility === "hidden",
      room_type_id: draftRoomType === "all" ? undefined : draftRoomType,
      start_date:
        hasCompleteRange && draftRange?.from
          ? format(draftRange.from, "yyyy-MM-dd")
          : undefined,
      end_date:
        hasCompleteRange && draftRange?.to
          ? format(draftRange.to, "yyyy-MM-dd")
          : undefined,
      page: 1,
    });
  };

  const handleToggle = async (review: AdminReview) => {
    setTogglingId(review.id);
    try {
      await moderate.mutateAsync({
        id: review.id,
        hidden: !review.hidden,
      });
      toast.success(
        review.hidden ? "Ulasan ditampilkan" : "Ulasan disembunyikan",
      );
    } catch (caught) {
      toast.error(getApiErrorMessage(caught));
    } finally {
      setTogglingId(null);
    }
  };

  const averageLabel = summary
    ? summary.average_rating.toLocaleString("id-ID", {
        maximumFractionDigits: 2,
      })
    : "0";

  return (
    <div className="flex flex-col gap-6">
      <HeroSection
        glowClassName="-right-20 -top-24"
        gridClassName="md:grid-cols-[minmax(0,1fr)_18rem]"
        eyebrow="Operasional"
        title="Moderasi ulasan"
        description="Pantau dan moderasi ulasan tamu. Ringkasan di samping mengikuti filter aktif."
        rightChildren={
          <InsetCard>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Mengikuti filter aktif
            </p>
            <div className="mt-3 flex items-end justify-between gap-3">
              <div>
                <div className="text-3xl font-semibold tabular-nums">
                  {isLoading ? (
                    <Skeleton className="h-9 w-12" />
                  ) : (
                    formatNumber(summary?.count ?? 0)
                  )}
                </div>
                <p className="text-xs text-muted-foreground">Ulasan</p>
              </div>
              <div className="text-right">
                <div className="text-xl font-semibold tabular-nums">
                  {isLoading ? (
                    <Skeleton className="ml-auto h-7 w-12" />
                  ) : (
                    averageLabel
                  )}
                </div>
                <p className="text-xs text-muted-foreground">Rata-rata</p>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-1.5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = summary
                  ? summary.distribution[
                      String(star) as "1" | "2" | "3" | "4" | "5"
                    ]
                  : 0;
                const total = summary?.count ?? 0;
                const width = total > 0 ? (count / total) * 100 : 0;

                return (
                  <div key={star} className="flex items-center gap-2">
                    <span className="w-8 shrink-0 text-xs text-muted-foreground">
                      {star} bintang
                    </span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-chart-2"
                        style={{ width: `${width}%` }}
                      />
                    </span>
                    <span className="w-6 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                      {formatNumber(count)}
                    </span>
                  </div>
                );
              })}
            </div>
          </InsetCard>
        }
      />

      <InsetCard
        className={ENTRY_REVEAL_CLASS}
        style={{ animationDelay: "80ms" }}
        innerClassName="p-4 sm:p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:items-end">
          <Field>
            <FieldLabel htmlFor="review-rating">Rating</FieldLabel>
            <Select
              value={draftRating}
              onValueChange={(value) => setDraftRating(value ?? "all")}
              items={RATING_ITEMS}
            >
              <SelectTrigger
                id="review-rating"
                className="h-11 w-full rounded-2xl px-4"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {RATING_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="review-visibility">Visibilitas</FieldLabel>
            <Select
              value={draftVisibility}
              onValueChange={(value) => setDraftVisibility(value ?? "all")}
              items={VISIBILITY_ITEMS}
            >
              <SelectTrigger
                id="review-visibility"
                className="h-11 w-full rounded-2xl px-4"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {VISIBILITY_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="review-room-type">Tipe kamar</FieldLabel>
            <Select
              value={draftRoomType}
              onValueChange={(value) => setDraftRoomType(value ?? "all")}
              items={roomItems}
            >
              <SelectTrigger
                id="review-room-type"
                className="h-11 w-full rounded-2xl px-4"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {roomItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <div className="sm:col-span-2 lg:col-span-2">
            <Field>
              <FieldLabel htmlFor="review-range">Rentang tanggal</FieldLabel>
              <DateRangePicker
                id="review-range"
                value={draftRange}
                onChange={setDraftRange}
                placeholder="Semua tanggal"
              />
            </Field>
          </div>

          <Button
            className="h-11 rounded-full px-5"
            onClick={handleApply}
            disabled={isFetching && !isLoading}
          >
            Terapkan filter
          </Button>
        </div>
      </InsetCard>

      {isLoading && <ReviewListSkeleton />}

      {!isLoading && isError && (
        <InsetCard innerClassName="p-0">
          <DataError
            title="Ulasan belum dapat dimuat"
            description="Periksa koneksi server, lalu coba lagi."
            onRetry={() => refetch()}
          />
        </InsetCard>
      )}

      {!isLoading && !isError && reviews.length === 0 && (
        <InsetCard innerClassName="p-0">
          <DataEmpty
            icon={IconMessageStar}
            title="Belum ada ulasan pada filter ini"
            description="Ubah rating, visibilitas, atau tanggal."
          />
        </InsetCard>
      )}

      {!isLoading && !isError && reviews.length > 0 && (
        <div className="flex flex-col gap-3">
          <ul className="flex flex-col gap-3">
            {reviews.map((review, index) => (
              <AdminReviewCard
                key={review.id}
                review={review}
                index={index}
                isPending={togglingId === review.id}
                onToggle={handleToggle}
              />
            ))}
          </ul>

          {meta && meta.total > 0 && (
            <InsetCard innerClassName="p-0">
              <PaginationBar
                page={meta.page}
                totalPages={meta.total_pages}
                total={meta.total}
                itemLabel="ulasan"
                disabled={isFetching}
                onPageChange={(page) =>
                  setApplied((previous) => ({ ...previous, page }))
                }
              />
            </InsetCard>
          )}
        </div>
      )}
    </div>
  );
}

export default function ReviewsPage() {
  return (
    <PermissionGuard permission="reviews.moderate">
      <ReviewsContent />
    </PermissionGuard>
  );
}
