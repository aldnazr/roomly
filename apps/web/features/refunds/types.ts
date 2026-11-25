export type RefundStatus = "pending" | "approved" | "rejected";

export interface Refund {
  id: string;
  reservation_id: number;
  payment_id: string;
  amount: number;
  currency: "IDR";
  reason: string | null;
  status: RefundStatus;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface RefundListResponse {
  data: Refund[];
}

export interface CreateRefundPayload {
  reservation_id: number;
  reason?: string;
}

export interface AdminRefund extends Refund {
  reservation: {
    id: number;
    status: string;
    check_in: string;
    check_out: string;
    total_price: number;
    room_type: { id: string; name: string } | null;
  } | null;
  guest: {
    id: number;
    name: string;
    email: string;
    phone: string | null;
  } | null;
  payment: {
    id: string;
    amount: number;
    currency: "IDR";
    method: string;
    bank: string | null;
    status: string;
    paid_at: string | null;
  } | null;
  requested_by: { id: number; name: string; email: string } | null;
  reviewed_by: { id: number; name: string; email: string } | null;
}

export interface AdminRefundFilters {
  status?: RefundStatus;
  page?: number;
  limit?: number;
  start_date?: string;
  end_date?: string;
  reservation_id?: number;
}

export interface AdminRefundResponse {
  data: AdminRefund[];
  meta: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
    filters: Record<string, unknown>;
  };
}
