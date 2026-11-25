import { db, query, queryOne } from "../../db";
import type { AdminRefundFilters } from "../schema";
import type {
  PaidPayment,
  RefundAdminRecord,
  RefundRecord,
  RefundRepository,
  RefundReservation,
} from "../application/ports";

const ADMIN_BASE = `
  SELECT
    rf.id AS id,
    rf.reservation_id AS reservation_id,
    rf.payment_id AS payment_id,
    rf.amount AS amount,
    rf.reason AS reason,
    rf.status AS status,
    rf.requested_by AS requested_by,
    rf.reviewed_by AS reviewed_by,
    rf.reviewed_at AS reviewed_at,
    rf.review_note AS review_note,
    rf.created_at AS created_at,
    rf.updated_at AS updated_at,
    r.status AS reservation_status,
    r.check_in AS reservation_check_in,
    r.check_out AS reservation_check_out,
    r.total_price AS reservation_total_price,
    r.room_type_id AS room_type_id,
    rt.name AS room_type_name,
    g.id AS guest_id,
    g.name AS guest_name,
    g.email AS guest_email,
    g.phone AS guest_phone,
    p.amount AS payment_amount,
    p.method AS payment_method,
    p.bank AS payment_bank,
    p.status AS payment_status,
    p.paid_at AS payment_paid_at,
    u_req.name AS requested_by_name,
    u_req.email AS requested_by_email,
    u_rev.name AS reviewed_by_name,
    u_rev.email AS reviewed_by_email
  FROM refunds rf
  LEFT JOIN reservations r ON r.id = rf.reservation_id
  LEFT JOIN room_types rt ON rt.id = r.room_type_id
  LEFT JOIN guests g ON g.id = r.guest_id
  LEFT JOIN payments p ON p.id = rf.payment_id
  LEFT JOIN users u_req ON u_req.id = rf.requested_by
  LEFT JOIN users u_rev ON u_rev.id = rf.reviewed_by
`;

function buildAdminWhere(filters: AdminRefundFilters): {
  clause: string;
  params: (string | number)[];
} {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.status) {
    conditions.push("rf.status = ?");
    params.push(filters.status);
  }
  if (filters.reservation_id) {
    conditions.push("rf.reservation_id = ?");
    params.push(filters.reservation_id);
  }
  if (filters.start_date) {
    conditions.push("substr(rf.created_at, 1, 10) >= ?");
    params.push(filters.start_date);
  }
  if (filters.end_date) {
    conditions.push("substr(rf.created_at, 1, 10) <= ?");
    params.push(filters.end_date);
  }

  return {
    clause: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
    params,
  };
}

export class LibsqlRefundRepository implements RefundRepository {
  async getUserEmail(userId: number) {
    const row = await queryOne<{ email: string }>("SELECT email FROM users WHERE id = ?", [userId]);
    return row?.email ?? null;
  }

  async getGuestEmail(guestId: number | null) {
    if (guestId === null) return null;
    const row = await queryOne<{ email: string | null }>("SELECT email FROM guests WHERE id = ?", [guestId]);
    return row?.email ?? null;
  }

  async getReservation(id: number) {
    return queryOne<RefundReservation>(
      "SELECT id, guest_id, status FROM reservations WHERE id = ?",
      [id],
    );
  }

  async getLatestPaidPayment(reservationId: number) {
    return queryOne<PaidPayment>(
      `SELECT id, amount
       FROM payments
       WHERE reservation_id = ? AND status = 'paid'
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
      [String(reservationId)],
    );
  }

  async create(input: {
    id: string;
    reservationId: number;
    paymentId: string;
    amount: number;
    reason: string | null;
    requestedBy: number;
    nowIso: string;
  }) {
    const row = await queryOne<RefundRecord>(
      `INSERT INTO refunds (
         id, reservation_id, payment_id, amount, reason, status,
         requested_by, created_at, updated_at
       )
       VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?)
       RETURNING *`,
      [
        input.id,
        input.reservationId,
        input.paymentId,
        input.amount,
        input.reason,
        input.requestedBy,
        input.nowIso,
        input.nowIso,
      ],
    );
    return row!;
  }

  async listByGuestEmail(email: string) {
    return query<RefundRecord>(
      `SELECT rf.*
       FROM refunds rf
       JOIN reservations r ON r.id = rf.reservation_id
       JOIN guests g ON g.id = r.guest_id
       WHERE g.email = ? COLLATE NOCASE
       ORDER BY rf.created_at DESC, rf.id DESC`,
      [email],
    );
  }

  async getById(id: string) {
    return queryOne<RefundRecord>("SELECT * FROM refunds WHERE id = ?", [id]);
  }

  async getAdminById(id: string) {
    return queryOne<RefundAdminRecord>(`${ADMIN_BASE} WHERE rf.id = ?`, [id]);
  }

  async listAdmin(filters: AdminRefundFilters, limit: number, offset: number) {
    const { clause, params } = buildAdminWhere(filters);
    return query<RefundAdminRecord>(
      `${ADMIN_BASE} ${clause} ORDER BY rf.created_at DESC, rf.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
  }

  async countAdmin(filters: AdminRefundFilters) {
    const { clause, params } = buildAdminWhere(filters);
    const row = await queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total FROM refunds rf ${clause}`,
      params,
    );
    return row?.total ?? 0;
  }

  async review(input: {
    id: string;
    status: "approved" | "rejected";
    reviewedBy: number;
    reviewedAt: string;
    note: string | null;
    nowIso: string;
  }) {
    const result = await db.execute({
      sql: `UPDATE refunds
            SET status = ?, reviewed_by = ?, reviewed_at = ?, review_note = ?, updated_at = ?
            WHERE id = ? AND status = 'pending'`,
      args: [input.status, input.reviewedBy, input.reviewedAt, input.note, input.nowIso, input.id],
    });
    return result.rowsAffected;
  }
}
