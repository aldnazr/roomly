import type { RefundStatus } from "../../shared/domain/statuses";
import type { AdminRefundFilters } from "../schema";

export type RefundRecord = {
  id: string;
  reservation_id: number;
  payment_id: string;
  amount: number;
  reason: string | null;
  status: RefundStatus;
  requested_by: number | null;
  reviewed_by: number | null;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  updated_at: string;
};

export type RefundAdminRecord = RefundRecord & {
  reservation_status: string | null;
  reservation_check_in: string | null;
  reservation_check_out: string | null;
  reservation_total_price: number | null;
  room_type_id: string | null;
  room_type_name: string | null;
  guest_id: number | null;
  guest_name: string | null;
  guest_email: string | null;
  guest_phone: string | null;
  payment_amount: number | null;
  payment_method: string | null;
  payment_bank: string | null;
  payment_status: string | null;
  payment_paid_at: string | null;
  requested_by_name: string | null;
  requested_by_email: string | null;
  reviewed_by_name: string | null;
  reviewed_by_email: string | null;
};

export type RefundReservation = {
  id: number;
  guest_id: number;
  status: string;
};

export type PaidPayment = {
  id: string;
  amount: number;
};

export interface RefundRepository {
  getUserEmail(userId: number): Promise<string | null>;
  getGuestEmail(guestId: number | null): Promise<string | null>;
  getReservation(id: number): Promise<RefundReservation | null>;
  getLatestPaidPayment(reservationId: number): Promise<PaidPayment | null>;
  create(input: {
    id: string;
    reservationId: number;
    paymentId: string;
    amount: number;
    reason: string | null;
    requestedBy: number;
    nowIso: string;
  }): Promise<RefundRecord>;
  listByGuestEmail(email: string): Promise<RefundRecord[]>;
  getById(id: string): Promise<RefundRecord | null>;
  getAdminById(id: string): Promise<RefundAdminRecord | null>;
  listAdmin(
    filters: AdminRefundFilters,
    limit: number,
    offset: number,
  ): Promise<RefundAdminRecord[]>;
  countAdmin(filters: AdminRefundFilters): Promise<number>;
  review(input: {
    id: string;
    status: "approved" | "rejected";
    reviewedBy: number;
    reviewedAt: string;
    note: string | null;
    nowIso: string;
  }): Promise<number>;
}
