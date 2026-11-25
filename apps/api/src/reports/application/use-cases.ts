import type { ReportFilters } from "../schema";
import { enumerateReportDates } from "../schema";
import type { ReportRepository } from "./ports";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function rate(occupied: number, available: number): number {
  if (available <= 0) return 0;
  return round2(Math.min(100, (occupied / available) * 100));
}

export class ReportService {
  constructor(private readonly repository: ReportRepository) {}

  async getOccupancyReport(filters: ReportFilters) {
    const dates = enumerateReportDates(filters.start_date, filters.end_date);
    const [roomTypes, occupiedRows] = await Promise.all([
      this.repository.listRoomTypeCounts(filters.room_type_id),
      this.repository.listOccupiedNights(filters.start_date, filters.end_date, filters.room_type_id),
    ]);

    const totalRooms = roomTypes.reduce((sum, roomType) => sum + roomType.total_rooms, 0);
    const occupiedByDate = new Map<string, Map<string, number>>();
    const occupiedByType = new Map<string, number>();

    for (const row of occupiedRows) {
      const day = occupiedByDate.get(row.date) ?? new Map<string, number>();
      day.set(row.room_type_id, row.occupied_rooms);
      occupiedByDate.set(row.date, day);
      occupiedByType.set(
        row.room_type_id,
        (occupiedByType.get(row.room_type_id) ?? 0) + row.occupied_rooms,
      );
    }

    const daily = dates.map((date) => {
      const day = occupiedByDate.get(date);
      let occupied = 0;
      if (day) {
        for (const count of day.values()) occupied += count;
      }

      return {
        date,
        total_rooms: totalRooms,
        occupied_rooms: occupied,
        occupancy_rate: rate(occupied, totalRooms),
      };
    });

    const roomNightsOccupied = daily.reduce((sum, day) => sum + day.occupied_rooms, 0);
    const roomNightsAvailable = totalRooms * dates.length;

    const byRoomType = roomTypes.map((roomType) => {
      const occupied = occupiedByType.get(roomType.room_type_id) ?? 0;
      const available = roomType.total_rooms * dates.length;

      return {
        room_type: { id: roomType.room_type_id, name: roomType.room_type_name },
        total_rooms: roomType.total_rooms,
        room_nights_available: available,
        room_nights_occupied: occupied,
        occupancy_rate: rate(occupied, available),
      };
    });

    return {
      range: {
        start_date: filters.start_date,
        end_date: filters.end_date,
        days: dates.length,
      },
      summary: {
        total_rooms: totalRooms,
        room_nights_available: roomNightsAvailable,
        room_nights_occupied: roomNightsOccupied,
        occupancy_rate: rate(roomNightsOccupied, roomNightsAvailable),
      },
      daily,
      by_room_type: byRoomType,
    };
  }

  async getRevenueReport(filters: ReportFilters) {
    const dates = enumerateReportDates(filters.start_date, filters.end_date);
    const [paidRows, refundRows] = await Promise.all([
      this.repository.listPaidRevenue(filters.start_date, filters.end_date, filters.room_type_id),
      this.repository.listRefundRevenue(filters.start_date, filters.end_date, filters.room_type_id),
    ]);

    type DailyTotal = { gross: number; refunds: number; paidCount: number; refundCount: number };
    type TypeTotal = { id: string; name: string | null; gross: number; refunds: number };

    const dailyTotals = new Map<string, DailyTotal>();
    const typeTotals = new Map<string, TypeTotal>();
    const methodTotals = new Map<string, { gross: number; count: number }>();

    let grossRevenue = 0;
    let refundsTotal = 0;
    let paidPaymentCount = 0;
    let refundCount = 0;

    for (const row of paidRows) {
      const daily = dailyTotals.get(row.date) ?? {
        gross: 0,
        refunds: 0,
        paidCount: 0,
        refundCount: 0,
      };
      daily.gross += row.amount;
      daily.paidCount += row.payment_count;
      dailyTotals.set(row.date, daily);

      const type = typeTotals.get(row.room_type_id) ?? {
        id: row.room_type_id,
        name: row.room_type_name,
        gross: 0,
        refunds: 0,
      };
      type.gross += row.amount;
      typeTotals.set(row.room_type_id, type);

      const method = methodTotals.get(row.method) ?? { gross: 0, count: 0 };
      method.gross += row.amount;
      method.count += row.payment_count;
      methodTotals.set(row.method, method);

      grossRevenue += row.amount;
      paidPaymentCount += row.payment_count;
    }

    for (const row of refundRows) {
      const daily = dailyTotals.get(row.date) ?? {
        gross: 0,
        refunds: 0,
        paidCount: 0,
        refundCount: 0,
      };
      daily.refunds += row.amount;
      daily.refundCount += row.refund_count;
      dailyTotals.set(row.date, daily);

      const type = typeTotals.get(row.room_type_id) ?? {
        id: row.room_type_id,
        name: row.room_type_name,
        gross: 0,
        refunds: 0,
      };
      type.refunds += row.amount;
      typeTotals.set(row.room_type_id, type);

      refundsTotal += row.amount;
      refundCount += row.refund_count;
    }

    const daily = dates.map((date) => {
      const total = dailyTotals.get(date);
      const gross = total?.gross ?? 0;
      const refunds = total?.refunds ?? 0;

      return {
        date,
        gross_revenue: gross,
        refunds_total: refunds,
        net_revenue: gross - refunds,
        paid_payment_count: total?.paidCount ?? 0,
        refund_count: total?.refundCount ?? 0,
      };
    });

    const byRoomType = [...typeTotals.values()]
      .map((total) => ({
        room_type: { id: total.id, name: total.name },
        gross_revenue: total.gross,
        refunds_total: total.refunds,
        net_revenue: total.gross - total.refunds,
      }))
      .sort((a, b) =>
        (a.room_type.name ?? a.room_type.id).localeCompare(b.room_type.name ?? b.room_type.id),
      );

    const byPaymentMethod = [...methodTotals.entries()]
      .map(([method, total]) => ({
        method,
        gross_revenue: total.gross,
        payment_count: total.count,
      }))
      .sort((a, b) => a.method.localeCompare(b.method));

    return {
      range: {
        start_date: filters.start_date,
        end_date: filters.end_date,
        days: dates.length,
      },
      currency: "IDR",
      summary: {
        gross_revenue: grossRevenue,
        refunds_total: refundsTotal,
        net_revenue: grossRevenue - refundsTotal,
        paid_payment_count: paidPaymentCount,
        refund_count: refundCount,
      },
      daily,
      by_room_type: byRoomType,
      by_payment_method: byPaymentMethod,
    };
  }
}
