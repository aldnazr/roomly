import { InsetCard } from "@/components/inset-card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatNumber, formatRupiah } from "@/lib/utils";
import type { RevenueReport as RevenueReportData } from "../types";
import { bucketRevenue, getGranularity, toRevenueChartData } from "../utils";
import { BarChart } from "./bar-chart";

const GRANULARITY_LABEL = {
  day: "harian",
  week: "mingguan",
  month: "bulanan",
} as const;

function methodLabel(method: string): string {
  if (method === "va") return "Virtual Account";
  if (method === "qris") return "QRIS";
  return method.toUpperCase();
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl bg-muted/50 p-4 ring-1 ring-foreground/5">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-2 font-heading text-xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
    </div>
  );
}

export function RevenueReport({ data }: { data: RevenueReportData }) {
  const granularity = getGranularity(data.range.days);
  const buckets = bucketRevenue(data.daily, granularity);
  const chartData = toRevenueChartData(buckets);
  const summary = data.summary;
  const hasActivity =
    summary.paid_payment_count > 0 || summary.refund_count > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <SummaryCard
          label="Pendapatan bruto"
          value={formatRupiah(summary.gross_revenue)}
        />
        <SummaryCard
          label="Refund disetujui"
          value={formatRupiah(summary.refunds_total)}
        />
        <SummaryCard
          label="Pendapatan bersih"
          value={formatRupiah(summary.net_revenue)}
        />
        <SummaryCard
          label="Pembayaran lunas"
          value={formatNumber(summary.paid_payment_count)}
        />
        <SummaryCard
          label="Jumlah refund"
          value={formatNumber(summary.refund_count)}
        />
      </div>

      {!hasActivity && (
        <p className="rounded-2xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground ring-1 ring-foreground/5">
          Belum ada pembayaran lunas pada rentang ini.
        </p>
      )}

      <InsetCard as="section" innerClassName="p-4 sm:p-5">
        <BarChart
          title="Tren pendapatan bersih"
          description={`Rincian ${GRANULARITY_LABEL[granularity]} setelah refund disetujui.`}
          summary={`Pendapatan bersih ${formatRupiah(
            summary.net_revenue,
          )} setelah refund ${formatRupiah(summary.refunds_total)} pada rentang ini.`}
          valueLabel="Pendapatan bersih"
          data={chartData}
        />
      </InsetCard>

      <InsetCard as="section" innerClassName="p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-1">
          <h2 className="font-heading text-base font-medium">
            Pendapatan per tipe kamar
          </h2>
          <p className="text-sm text-muted-foreground">
            Bruto, refund, dan bersih untuk setiap tipe kamar.
          </p>
        </div>
        {data.by_room_type.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada pendapatan per tipe kamar pada rentang ini.
          </p>
        ) : (
          <Table className="min-w-[36rem]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Tipe kamar</TableHead>
                <TableHead className="text-right">Bruto</TableHead>
                <TableHead className="text-right">Refund</TableHead>
                <TableHead className="text-right">Bersih</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.by_room_type.map((item) => (
                <TableRow key={item.room_type.id}>
                  <TableCell className="font-medium">
                    {item.room_type.name}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatRupiah(item.gross_revenue)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatRupiah(item.refunds_total)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatRupiah(item.net_revenue)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </InsetCard>

      <InsetCard as="section" innerClassName="p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-1">
          <h2 className="font-heading text-base font-medium">
            Pendapatan per metode pembayaran
          </h2>
          <p className="text-sm text-muted-foreground">
            Bruto dan jumlah pembayaran lunas per metode.
          </p>
        </div>
        {data.by_payment_method.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada pembayaran lunas pada rentang ini.
          </p>
        ) : (
          <Table className="min-w-[28rem]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Metode</TableHead>
                <TableHead className="text-right">Jumlah</TableHead>
                <TableHead className="text-right">Bruto</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.by_payment_method.map((item) => (
                <TableRow key={item.method}>
                  <TableCell className="font-medium">
                    {methodLabel(item.method)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(item.payment_count)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatRupiah(item.gross_revenue)}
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
