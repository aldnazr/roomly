import type { AdminReviewFilters } from "../schema";

export type ReviewRecord = {
  id: number;
  reservation_id: number;
  rating: number;
  comment: string | null;
  hidden: number;
  created_at: string;
  updated_at: string;
};

export type ReviewAdminRecord = ReviewRecord & {
  reservation_status: string | null;
  check_in: string | null;
  check_out: string | null;
  total_price: number | null;
  guest_id: number | null;
  guest_name: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  room_type_id: string | null;
  room_type_name: string | null;
};

export type ReviewSummaryRecord = {
  count: number;
  average_rating: number;
  rating_1: number;
  rating_2: number;
  rating_3: number;
  rating_4: number;
  rating_5: number;
};

export type ReviewReservation = {
  id: number;
  guest_id: number;
  status: string;
};

export interface ReviewRepository {
  getUserEmail(userId: number): Promise<string | null>;
  getGuestEmail(guestId: number | null): Promise<string | null>;
  getReservation(id: number): Promise<ReviewReservation | null>;
  create(input: {
    reservationId: number;
    rating: number;
    comment: string | null;
    nowIso: string;
  }): Promise<ReviewRecord>;
  getById(id: number): Promise<ReviewRecord | null>;
  listAdmin(
    filters: AdminReviewFilters,
    limit: number,
    offset: number,
  ): Promise<ReviewAdminRecord[]>;
  countAdmin(filters: AdminReviewFilters): Promise<number>;
  summarize(filters: AdminReviewFilters): Promise<ReviewSummaryRecord>;
  updateHidden(id: number, hidden: boolean, nowIso: string): Promise<ReviewRecord | null>;
}
