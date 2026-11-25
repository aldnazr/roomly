"use client";

import { useState } from "react";
import { format } from "date-fns";
import { IconReceiptRefund } from "@tabler/icons-react";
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
import { AdminRefundReviewDialog } from "@/features/refunds/components/admin-refund-review-dialog";
import type { RefundReviewMode } from "@/features/refunds/components/admin-refund-review-dialog";
import { AdminRefundTable } from "@/features/refunds/components/admin-refund-table";
import { useAdminRefunds } from "@/features/refunds/use-refund";
import { ENTRY_REVEAL_CLASS } from "@/lib/utils";
import type {
  AdminRefund,
  AdminRefundFilters,
  RefundStatus,
} from "@/features/refunds/types";

const PAGE_SIZE = 20;

const STATUS_ITEMS = [
  { label: "Menunggu", value: "pending" },
  { label: "Disetujui", value: "approved" },
  { label: "Ditolak", value: "rejected" },
];

type AppliedFilters = {
  status: RefundStatus;
  start_date?: string;
  end_date?: string;
  page: number;
};

function RefundTableSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 px-4 pb-4"
      aria-busy="true"
      aria-label="Memuat antrean refund"
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="grid gap-3 rounded-2xl bg-muted/30 p-4 sm:grid-cols-4"
        >
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

function RefundsContent() {
  const [draftStatus, setDraftStatus] = useState<RefundStatus>("pending");
  const [draftRange, setDraftRange] = useState<DateRange | undefined>();
  const [applied, setApplied] = useState<AppliedFilters>({
    status: "pending",
    page: 1,
  });
  const [dialog, setDialog] = useState<{
    refund: AdminRefund;
    mode: RefundReviewMode;
  } | null>(null);

  const filters: AdminRefundFilters = {
    status: applied.status,
    page: applied.page,
    limit: PAGE_SIZE,
    start_date: applied.start_date,
    end_date: applied.end_date,
  };

  const { data, isLoading, isError, refetch, isFetching } =
    useAdminRefunds(filters);
  const pendingQuery = useAdminRefunds({
    status: "pending",
    page: 1,
    limit: 1,
  });

  const refunds = data?.data ?? [];
  const meta = data?.meta;
  const pendingCount = pendingQuery.data?.meta.total ?? 0;

  const handleApply = () => {
    const hasCompleteRange = Boolean(draftRange?.from && draftRange?.to);
    setApplied({
      status: draftStatus,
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

  return (
    <div className="flex flex-col gap-6">
      <HeroSection
        glowClassName="-right-20 -top-24"
        gridClassName="md:grid-cols-[minmax(0,1fr)_16rem]"
        eyebrow="Operasional"
        title="Antrean refund"
        description="Tinjau permintaan refund tamu. Menyetujui refund hanya mencatat keputusan, tidak memindahkan dana."
        rightChildren={
          <InsetCard>
            <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/10">
              <IconReceiptRefund
                className="size-5"
                stroke={1.5}
                aria-hidden="true"
              />
            </span>
            <div className="mt-5 text-3xl font-semibold tabular-nums">
              {pendingQuery.isLoading ? (
                <Skeleton className="h-9 w-14" />
              ) : (
                pendingCount
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Menunggu keputusan
            </p>
          </InsetCard>
        }
      />

      <InsetCard
        className={ENTRY_REVEAL_CLASS}
        style={{ animationDelay: "80ms" }}
        innerClassName="p-4 sm:p-5"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] lg:items-end">
          <Field>
            <FieldLabel htmlFor="refund-status">Status</FieldLabel>
            <Select
              value={draftStatus}
              onValueChange={(value) =>
                setDraftStatus((value ?? "pending") as RefundStatus)
              }
              items={STATUS_ITEMS}
            >
              <SelectTrigger
                id="refund-status"
                className="h-11 w-full rounded-2xl px-4"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {STATUS_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="refund-range">Rentang tanggal</FieldLabel>
            <DateRangePicker
              id="refund-range"
              value={draftRange}
              onChange={setDraftRange}
              placeholder="Semua tanggal"
            />
          </Field>

          <Button
            className="h-11 rounded-full px-5"
            onClick={handleApply}
            disabled={isFetching && !isLoading}
          >
            Terapkan filter
          </Button>
        </div>
      </InsetCard>

      <InsetCard
        className={ENTRY_REVEAL_CLASS}
        style={{ animationDelay: "160ms" }}
        innerClassName="p-0"
      >
        <div className="flex flex-wrap items-start justify-between gap-2 px-4 pt-4 sm:px-5">
          <div>
            <h2 className="font-heading text-base font-medium">
              Daftar refund
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Keputusan tercatat tanpa perpindahan dana otomatis.
            </p>
          </div>
          {!isLoading && !isError && meta && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {refunds.length} dari {meta.total}
            </span>
          )}
        </div>

        <div className="mt-4">
          {isLoading && <RefundTableSkeleton />}
          {!isLoading && isError && (
            <DataError
              title="Antrean refund belum dapat dimuat"
              description="Periksa koneksi server, lalu coba lagi."
              onRetry={() => refetch()}
            />
          )}
          {!isLoading && !isError && refunds.length === 0 && (
            <DataEmpty
              icon={IconReceiptRefund}
              title="Belum ada refund pada filter ini"
              description="Ubah status atau rentang tanggal."
            />
          )}
          {!isLoading && !isError && refunds.length > 0 && (
            <AdminRefundTable
              refunds={refunds}
              onApprove={(refund) => setDialog({ refund, mode: "approve" })}
              onReject={(refund) => setDialog({ refund, mode: "reject" })}
            />
          )}
        </div>

        {!isLoading && !isError && meta && meta.total > 0 && (
          <PaginationBar
            page={meta.page}
            totalPages={meta.total_pages}
            total={meta.total}
            itemLabel="refund"
            disabled={isFetching}
            onPageChange={(page) =>
              setApplied((previous) => ({ ...previous, page }))
            }
          />
        )}
      </InsetCard>

      <AdminRefundReviewDialog
        refund={dialog?.refund ?? null}
        mode={dialog?.mode ?? "approve"}
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) setDialog(null);
        }}
      />
    </div>
  );
}

export default function RefundsPage() {
  return (
    <PermissionGuard permission="refunds.approve">
      <RefundsContent />
    </PermissionGuard>
  );
}
