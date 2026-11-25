import { query } from "../../db";
import type {
  OccupiedNightRow,
  PaidRevenueRow,
  RefundRevenueRow,
  ReportRepository,
  RoomTypeRoomCountRow,
} from "../application/ports";

export class LibsqlReportRepository implements ReportRepository {
  async listRoomTypeCounts(roomTypeId?: string) {
    const filter = roomTypeId ? "WHERE rt.id = ?" : "";
    const params = roomTypeId ? [roomTypeId] : [];

    return query<RoomTypeRoomCountRow>(
      `SELECT rt.id AS room_type_id, rt.name AS room_type_name, COUNT(rm.id) AS total_rooms
       FROM room_types rt
       LEFT JOIN rooms rm ON rm.room_type_id = rt.id
       ${filter}
       GROUP BY rt.id, rt.name
       ORDER BY rt.name ASC, rt.id ASC`,
      params,
    );
  }

  async listOccupiedNights(startDate: string, endDate: string, roomTypeId?: string) {
    const filter = roomTypeId ? "AND r.room_type_id = ?" : "";
    const params: string[] = [startDate, endDate];
    if (roomTypeId) params.push(roomTypeId);

    return query<OccupiedNightRow>(
      `WITH RECURSIVE dates(day) AS (
         SELECT ?
         UNION ALL
         SELECT date(day, '+1 day') FROM dates WHERE day < ?
       )
       SELECT dates.day AS date, r.room_type_id AS room_type_id, COUNT(*) AS occupied_rooms
       FROM dates
       JOIN reservations r
         ON r.check_in <= dates.day
        AND r.check_out > dates.day
        AND r.status IN ('confirmed', 'checked_in', 'checked_out')
       ${filter}
       GROUP BY dates.day, r.room_type_id
       ORDER BY dates.day ASC, r.room_type_id ASC`,
      params,
    );
  }

  async listPaidRevenue(startDate: string, endDate: string, roomTypeId?: string) {
    const filter = roomTypeId ? "AND r.room_type_id = ?" : "";
    const params: string[] = [startDate, endDate];
    if (roomTypeId) params.push(roomTypeId);

    return query<PaidRevenueRow>(
      `SELECT
         substr(p.paid_at, 1, 10) AS date,
         r.room_type_id AS room_type_id,
         rt.name AS room_type_name,
         p.method AS method,
         SUM(p.amount) AS amount,
         COUNT(*) AS payment_count
       FROM payments p
       JOIN reservations r ON r.id = p.reservation_id
       LEFT JOIN room_types rt ON rt.id = r.room_type_id
       WHERE p.status = 'paid'
         AND p.paid_at IS NOT NULL
         AND substr(p.paid_at, 1, 10) >= ?
         AND substr(p.paid_at, 1, 10) <= ?
       ${filter}
       GROUP BY date, r.room_type_id, rt.name, p.method
       ORDER BY date ASC, r.room_type_id ASC, p.method ASC`,
      params,
    );
  }

  async listRefundRevenue(startDate: string, endDate: string, roomTypeId?: string) {
    const filter = roomTypeId ? "AND r.room_type_id = ?" : "";
    const params: string[] = [startDate, endDate];
    if (roomTypeId) params.push(roomTypeId);

    return query<RefundRevenueRow>(
      `SELECT
         substr(rf.reviewed_at, 1, 10) AS date,
         r.room_type_id AS room_type_id,
         rt.name AS room_type_name,
         SUM(rf.amount) AS amount,
         COUNT(*) AS refund_count
       FROM refunds rf
       JOIN reservations r ON r.id = rf.reservation_id
       LEFT JOIN room_types rt ON rt.id = r.room_type_id
       WHERE rf.status = 'approved'
         AND rf.reviewed_at IS NOT NULL
         AND substr(rf.reviewed_at, 1, 10) >= ?
         AND substr(rf.reviewed_at, 1, 10) <= ?
       ${filter}
       GROUP BY date, r.room_type_id, rt.name
       ORDER BY date ASC, r.room_type_id ASC`,
      params,
    );
  }
}
