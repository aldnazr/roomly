import type { RefundAdminRecord, RefundRecord } from "./ports";

export function toRefundDTO(row: RefundRecord) {
  return {
    id: row.id,
    reservation_id: row.reservation_id,
    payment_id: row.payment_id,
    amount: row.amount,
    currency: "IDR",
    reason: row.reason,
    status: row.status,
    reviewed_at: row.reviewed_at,
    review_note: row.review_note,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function toAdminRefundDTO(row: RefundAdminRecord) {
  return {
    ...toRefundDTO(row),
    reservation:
      row.reservation_status === null
        ? null
        : {
            id: row.reservation_id,
            status: row.reservation_status,
            check_in: row.reservation_check_in,
            check_out: row.reservation_check_out,
            total_price: row.reservation_total_price,
            room_type:
              row.room_type_id === null
                ? null
                : { id: row.room_type_id, name: row.room_type_name },
          },
    guest:
      row.guest_id === null
        ? null
        : {
            id: row.guest_id,
            name: row.guest_name,
            email: row.guest_email,
            phone: row.guest_phone,
          },
    payment:
      row.payment_amount === null
        ? null
        : {
            id: row.payment_id,
            amount: row.payment_amount,
            currency: "IDR",
            method: row.payment_method,
            bank: row.payment_bank,
            status: row.payment_status,
            paid_at: row.payment_paid_at,
          },
    requested_by:
      row.requested_by === null
        ? null
        : {
            id: row.requested_by,
            name: row.requested_by_name,
            email: row.requested_by_email,
          },
    reviewed_by:
      row.reviewed_by === null
        ? null
        : {
            id: row.reviewed_by,
            name: row.reviewed_by_name,
            email: row.reviewed_by_email,
          },
  };
}
