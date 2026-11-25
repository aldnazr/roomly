import { query, queryOne } from "../../db";
import type { AdminReviewFilters } from "../schema";
import type {
  ReviewAdminRecord,
  ReviewRecord,
  ReviewRepository,
  ReviewReservation,
  ReviewSummaryRecord,
} from "../application/ports";

const ADMIN_BASE = `
  SELECT
    rv.id AS id,
    rv.reservation_id AS reservation_id,
    rv.rating AS rating,
    rv.comment AS comment,
    rv.hidden AS hidden,
    rv.created_at AS created_at,
    rv.updated_at AS updated_at,
    r.status AS reservation_status,
    r.check_in AS check_in,
    r.check_out AS check_out,
    r.total_price AS total_price,
    g.id AS guest_id,
    g.name AS guest_name,
    g.email AS guest_email,
    g.phone AS guest_phone,
    rt.id AS room_type_id,
    rt.name AS room_type_name
  FROM reviews rv
  LEFT JOIN reservations r ON r.id = rv.reservation_id
  LEFT JOIN guests g ON g.id = r.guest_id
  LEFT JOIN room_types rt ON rt.id = r.room_type_id
`;

function buildWhere(filters: AdminReviewFilters): {
  clause: string;
  params: (string | number)[];
} {
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (filters.rating) {
    conditions.push("rv.rating = ?");
    params.push(filters.rating);
  }
  if (filters.room_type_id) {
    conditions.push("r.room_type_id = ?");
    params.push(filters.room_type_id);
  }
  if (filters.hidden !== undefined) {
    conditions.push("rv.hidden = ?");
    params.push(filters.hidden ? 1 : 0);
  }
  if (filters.start_date) {
    conditions.push("substr(rv.created_at, 1, 10) >= ?");
    params.push(filters.start_date);
  }
  if (filters.end_date) {
    conditions.push("substr(rv.created_at, 1, 10) <= ?");
    params.push(filters.end_date);
  }

  return {
    clause: conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "",
    params,
  };
}

export class LibsqlReviewRepository implements ReviewRepository {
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
    return queryOne<ReviewReservation>(
      "SELECT id, guest_id, status FROM reservations WHERE id = ?",
      [id],
    );
  }

  async create(input: {
    reservationId: number;
    rating: number;
    comment: string | null;
    nowIso: string;
  }) {
    const row = await queryOne<ReviewRecord>(
      `INSERT INTO reviews (reservation_id, rating, comment, hidden, created_at, updated_at)
       VALUES (?, ?, ?, 0, ?, ?)
       RETURNING *`,
      [input.reservationId, input.rating, input.comment, input.nowIso, input.nowIso],
    );
    return row!;
  }

  async getById(id: number) {
    return queryOne<ReviewRecord>("SELECT * FROM reviews WHERE id = ?", [id]);
  }

  async listAdmin(filters: AdminReviewFilters, limit: number, offset: number) {
    const { clause, params } = buildWhere(filters);
    return query<ReviewAdminRecord>(
      `${ADMIN_BASE} ${clause} ORDER BY rv.created_at DESC, rv.id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );
  }

  async countAdmin(filters: AdminReviewFilters) {
    const { clause, params } = buildWhere(filters);
    const row = await queryOne<{ total: number }>(
      `SELECT COUNT(*) AS total
       FROM reviews rv
       LEFT JOIN reservations r ON r.id = rv.reservation_id
       ${clause}`,
      params,
    );
    return row?.total ?? 0;
  }

  async summarize(filters: AdminReviewFilters) {
    const { clause, params } = buildWhere(filters);
    const row = await queryOne<ReviewSummaryRecord>(
      `SELECT
         COUNT(*) AS count,
         COALESCE(AVG(rv.rating), 0) AS average_rating,
         COALESCE(SUM(CASE WHEN rv.rating = 1 THEN 1 ELSE 0 END), 0) AS rating_1,
         COALESCE(SUM(CASE WHEN rv.rating = 2 THEN 1 ELSE 0 END), 0) AS rating_2,
         COALESCE(SUM(CASE WHEN rv.rating = 3 THEN 1 ELSE 0 END), 0) AS rating_3,
         COALESCE(SUM(CASE WHEN rv.rating = 4 THEN 1 ELSE 0 END), 0) AS rating_4,
         COALESCE(SUM(CASE WHEN rv.rating = 5 THEN 1 ELSE 0 END), 0) AS rating_5
       FROM reviews rv
       LEFT JOIN reservations r ON r.id = rv.reservation_id
       ${clause}`,
      params,
    );

    return (
      row ?? {
        count: 0,
        average_rating: 0,
        rating_1: 0,
        rating_2: 0,
        rating_3: 0,
        rating_4: 0,
        rating_5: 0,
      }
    );
  }

  async updateHidden(id: number, hidden: boolean, nowIso: string) {
    return queryOne<ReviewRecord>(
      `UPDATE reviews SET hidden = ?, updated_at = ? WHERE id = ? RETURNING *`,
      [hidden ? 1 : 0, nowIso, id],
    );
  }
}
