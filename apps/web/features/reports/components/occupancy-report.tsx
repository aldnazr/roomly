import { IconBed } from "@tabler/icons-react";
import { InsetCard } from "@/components/inset-card";
import { DataEmpty } from "@/components/data-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNumber, formatPercent } from "@/lib/utils";
import type { OccupancyReport as OccupancyReportData } from "../types";
import {
  bucketOccupancy,
  getGranularity,
  toOccupancyChartData,
} from "../utils";
import { BarChart } from "./bar-chart";

const GRANULARITY_LABEL = {
  day: "harian",
  week: "mingguan",
  month: "bulanan",
} as const;

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl bg-muted/50 p-4 ring-1 ring-foreground/5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 font-heading text-2xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
    </div>
  );
}

export function OccupancyReport({ data }: { data: OccupancyReportData }) {
  if (data.summary.total_rooms === 0 || data.daily.length === 0) {
    return (
      <InsetCard as="section">
        <DataEmpty
          icon={IconBed}
          title="Belum ada data keterisian"
          description="Tidak ada kamar atau data harian pada filter ini. Ubah rentang tanggal atau tipe kamar, lalu terapkan lagi."
        />
      </InsetCard>
    );
  }

  const granularity = getGranularity(data.range.days);
  const buckets = bucketOccupancy(data.daily, granularity);
  const chartData = toOccupancyChartData(buckets);
  const summary = data.summary;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          label="Total kamar"
          value={formatNumber(summary.total_rooms)}
        />
        <SummaryCard
          label="Room night tersedia"
          value={formatNumber(summary.room_nights_available)}
        />
        <SummaryCard
          label="Room night terisi"
          value={formatNumber(summary.room_nights_occupied)}
        />
        <SummaryCard
          label="Keterisian"
          value={formatPercent(summary.occupancy_rate)}
        />
      </div>

      <InsetCard as="section" innerClassName="p-4 sm:p-5">
        <BarChart
          title="Tren keterisian"
          description={`Rincian ${GRANULARITY_LABEL[granularity]} pada rentang ini.`}
          summary={`Rata-rata keterisian ${formatPercent(
            summary.occupancy_rate,
          )} dengan ${formatNumber(
            summary.room_nights_occupied,
          )} dari ${formatNumber(
            summary.room_nights_available,
          )} room night terisi.`}
          valueLabel="Keterisian"
          data={chartData}
        />
      </InsetCard>

      <InsetCard as="section" innerClassName="p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-1">
          <h2 className="font-heading text-base font-medium">
            Rincian per tipe kamar
          </h2>
          <p className="text-sm text-muted-foreground">
            Room night dan keterisian untuk setiap tipe kamar pada rentang ini.
          </p>
        </div>
        {data.by_room_type.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada rincian tipe kamar pada rentang ini.
          </p>
        ) : (
          <Table className="min-w-[40rem]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Tipe kamar</TableHead>
                <TableHead className="text-right">Kamar</TableHead>
                <TableHead className="text-right">Tersedia</TableHead>
                <TableHead className="text-right">Terisi</TableHead>
                <TableHead className="text-right">Keterisian</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.by_room_type.map((item) => (
                <TableRow key={item.room_type.id}>
                  <TableCell className="font-medium">
                    {item.room_type.name}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(item.total_rooms)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(item.room_nights_available)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(item.room_nights_occupied)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatPercent(item.occupancy_rate)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </InsetCard>
    </div>
  );
}
