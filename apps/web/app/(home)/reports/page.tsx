"use client";

import { useEffect, useState } from "react";
import { format, startOfDay, subDays } from "date-fns";
import { IconChartBar } from "@tabler/icons-react";
import { DataError } from "@/components/data-state";
import { HeroSection } from "@/components/hero-section";
import { InsetCard } from "@/components/inset-card";
import { PermissionGuard } from "@/components/permission-guard";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthMe } from "@/features/auth/use-auth";
import { usePublicRooms } from "@/features/room/use-public-room";
import { OccupancyReport } from "@/features/reports/components/occupancy-report";
import { ReportFiltersForm } from "@/features/reports/components/report-filters";
import { RevenueReport } from "@/features/reports/components/revenue-report";
import {
  useOccupancyReport,
  useRevenueReport,
} from "@/features/reports/use-report";
import type { ReportFilters } from "@/features/reports/types";
import { ENTRY_REVEAL_CLASS, formatDate } from "@/lib/utils";

function PageSkeleton() {
  return (
    <div
      className="flex flex-col gap-6"
      aria-busy="true"
      aria-label="Memuat laporan"
    >
      <Skeleton className="h-44 rounded-4xl" />
      <Skeleton className="h-28 rounded-[2rem]" />
      <ReportSkeleton />
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div
      className="flex flex-col gap-4"
      aria-busy="true"
      aria-label="Memuat laporan"
    >
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-[2rem]" />
      <Skeleton className="h-44 rounded-[2rem]" />
    </div>
  );
}

function SectionHeading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="font-heading text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <p className="text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function ReportsContent() {
  const [mounted, setMounted] = useState(false);
  const { data: userData } = useAuthMe();
  const permissions = userData?.data?.permissions ?? [];
  const canOccupancy = permissions.includes("reports.occupancy.view");
  const canRevenue = permissions.includes("reports.revenue.view");

  const [defaultRange] = useState(() => {
    const today = startOfDay(new Date());
    return { from: startOfDay(subDays(today, 29)), to: today };
  });

  const [filters, setFilters] = useState<ReportFilters>(() => ({
    start_date: format(defaultRange.from, "yyyy-MM-dd"),
    end_date: format(defaultRange.to, "yyyy-MM-dd"),
  }));

  const roomsQuery = usePublicRooms();
  const rooms = roomsQuery.data?.data ?? [];

  const occupancy = useOccupancyReport(filters, canOccupancy && mounted);
  const revenue = useRevenueReport(filters, canRevenue && mounted);
  const isApplying = mounted && (occupancy.isFetching || revenue.isFetching);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return <PageSkeleton />;
  }

  return (
    <div className="flex flex-col gap-6">
      <HeroSection
        glowClassName="-right-20 -top-24"
        gridClassName="md:grid-cols-[minmax(0,1fr)_16rem]"
        eyebrow="Analitik"
        title="Laporan operasional"
        description="Pantau keterisian kamar dan pendapatan pada rentang yang sama. Tanggal laporan mengikuti UTC."
        rightChildren={
          <InsetCard>
            <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/10">
              <IconChartBar
                className="size-5"
                stroke={1.5}
                aria-hidden="true"
              />
            </span>
            <p className="mt-5 text-sm font-medium">Rentang aktif</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {formatDate(filters.start_date)} sampai{" "}
              {formatDate(filters.end_date)}
            </p>
          </InsetCard>
        }
      />

      <InsetCard
        className={ENTRY_REVEAL_CLASS}
        style={{ animationDelay: "80ms" }}
        innerClassName="p-4 sm:p-5"
      >
        <ReportFiltersForm
          defaultRange={defaultRange}
          roomTypes={rooms}
          onApply={setFilters}
          isApplying={isApplying}
        />
      </InsetCard>

      {canOccupancy ? (
        <section
          className={`flex flex-col gap-3 ${ENTRY_REVEAL_CLASS}`}
          style={{ animationDelay: "160ms" }}
        >
          <SectionHeading
            title="Keterisian kamar"
            description="Room night tersedia, terisi, dan keterisian per tipe kamar."
          />
          {occupancy.isLoading && <ReportSkeleton />}
          {!occupancy.isLoading && occupancy.isError && (
            <InsetCard innerClassName="p-0">
              <DataError
                title="Laporan belum dapat dimuat"
                description="Periksa koneksi server, lalu coba lagi."
                onRetry={() => occupancy.refetch()}
              />
            </InsetCard>
          )}
          {!occupancy.isLoading && !occupancy.isError && occupancy.data && (
            <OccupancyReport data={occupancy.data.data} />
          )}
        </section>
      ) : (
        <InsetCard innerClassName="p-4 sm:p-5">
          <p className="text-sm leading-6 text-muted-foreground">
            Anda tidak memiliki akses ke laporan keterisian. Hubungi admin jika
            membutuhkan akses ini.
          </p>
        </InsetCard>
      )}

      {canRevenue ? (
        <section
          className={`flex flex-col gap-3 ${ENTRY_REVEAL_CLASS}`}
          style={{ animationDelay: "240ms" }}
        >
          <SectionHeading
            title="Pendapatan"
            description="Pendapatan bruto, refund disetujui, dan pendapatan bersih."
          />
          {revenue.isLoading && <ReportSkeleton />}
          {!revenue.isLoading && revenue.isError && (
            <InsetCard innerClassName="p-0">
              <DataError
                title="Laporan belum dapat dimuat"
                description="Periksa koneksi server, lalu coba lagi."
                onRetry={() => revenue.refetch()}
              />
            </InsetCard>
          )}
          {!revenue.isLoading && !revenue.isError && revenue.data && (
            <RevenueReport data={revenue.data.data} />
          )}
        </section>
      ) : (
        <InsetCard innerClassName="p-4 sm:p-5">
          <p className="text-sm leading-6 text-muted-foreground">
            Anda tidak memiliki akses ke laporan pendapatan. Hubungi admin jika
            membutuhkan akses ini.
          </p>
        </InsetCard>
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <PermissionGuard
      permission={["reports.occupancy.view", "reports.revenue.view"]}
    >
      <ReportsContent />
    </PermissionGuard>
  );
}
