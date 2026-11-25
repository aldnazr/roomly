import { format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { formatPercent, formatRupiah } from "@/lib/utils";
import type { OccupancyDaily, RevenueDaily } from "./types";

export type Granularity = "day" | "week" | "month";

export interface ChartDatum {
  label: string;
  value: number;
  displayValue: string;
}

export function getGranularity(days: number): Granularity {
  if (days <= 31) return "day";
  if (days <= 120) return "week";
  return "month";
}

function bucketStart(date: Date, granularity: Granularity): Date {
  if (granularity === "week") return startOfWeek(date, { weekStartsOn: 1 });
  if (granularity === "month") return startOfMonth(date);
  return date;
}

function bucketKey(date: Date, granularity: Granularity): string {
  return format(bucketStart(date, granularity), "yyyy-MM-dd");
}

function bucketLabel(date: Date, granularity: Granularity): string {
  if (granularity === "month") {
    return format(date, "MMM yyyy", { locale: idLocale });
  }
  return format(date, "d MMM", { locale: idLocale });
}

export interface OccupancyBucket {
  key: string;
  label: string;
  days: number;
  totalRooms: number;
  occupiedRooms: number;
  rate: number;
}

export interface RevenueBucket {
  key: string;
  label: string;
  gross: number;
  refunds: number;
  net: number;
  paymentCount: number;
  refundCount: number;
}

export function bucketOccupancy(
  daily: OccupancyDaily[],
  granularity: Granularity,
): OccupancyBucket[] {
  const buckets = new Map<
    string,
    { label: string; days: number; totalRooms: number; occupiedRooms: number }
  >();

  for (const item of daily) {
    const date = parseISO(item.date);
    if (Number.isNaN(date.getTime())) continue;

    const key = bucketKey(date, granularity);
    const existing = buckets.get(key) ?? {
      label: bucketLabel(bucketStart(date, granularity), granularity),
      days: 0,
      totalRooms: 0,
      occupiedRooms: 0,
    };

    existing.days += 1;
    existing.totalRooms += item.total_rooms;
    existing.occupiedRooms += item.occupied_rooms;
    buckets.set(key, existing);
  }

  return Array.from(buckets.entries()).map(([key, value]) => ({
    key,
    label: value.label,
    days: value.days,
    totalRooms: value.totalRooms,
    occupiedRooms: value.occupiedRooms,
    rate:
      value.totalRooms > 0 ? (value.occupiedRooms / value.totalRooms) * 100 : 0,
  }));
}

export function bucketRevenue(
  daily: RevenueDaily[],
  granularity: Granularity,
): RevenueBucket[] {
  const buckets = new Map<
    string,
    {
      label: string;
      gross: number;
      refunds: number;
      net: number;
      paymentCount: number;
      refundCount: number;
    }
  >();

  for (const item of daily) {
    const date = parseISO(item.date);
    if (Number.isNaN(date.getTime())) continue;

    const key = bucketKey(date, granularity);
    const existing = buckets.get(key) ?? {
      label: bucketLabel(bucketStart(date, granularity), granularity),
      gross: 0,
      refunds: 0,
      net: 0,
      paymentCount: 0,
      refundCount: 0,
    };

    existing.gross += item.gross_revenue;
    existing.refunds += item.refunds_total;
    existing.net += item.net_revenue;
    existing.paymentCount += item.paid_payment_count;
    existing.refundCount += item.refund_count;
    buckets.set(key, existing);
  }

  return Array.from(buckets.entries()).map(([key, value]) => ({
    key,
    label: value.label,
    gross: value.gross,
    refunds: value.refunds,
    net: value.net,
    paymentCount: value.paymentCount,
    refundCount: value.refundCount,
  }));
}

export function toOccupancyChartData(buckets: OccupancyBucket[]): ChartDatum[] {
  return buckets.map((bucket) => ({
    label: bucket.label,
    value: bucket.rate,
    displayValue: formatPercent(bucket.rate),
  }));
}

export function toRevenueChartData(buckets: RevenueBucket[]): ChartDatum[] {
  return buckets.map((bucket) => ({
    label: bucket.label,
    value: bucket.net,
    displayValue: formatRupiah(bucket.net),
  }));
}
