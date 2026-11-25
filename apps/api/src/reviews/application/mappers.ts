import type { ReviewAdminRecord, ReviewRecord } from "./ports";

export function toReviewDTO(row: ReviewRecord) {
  return {
    id: row.id,
    reservation_id: row.reservation_id,
    rating: row.rating,
    comment: row.comment,
    hidden: row.hidden === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export function toAdminReviewDTO(row: ReviewAdminRecord) {
  return {
    ...toReviewDTO(row),
    reservation:
      row.reservation_status === null
        ? null
        : {
            id: row.reservation_id,
            status: row.reservation_status,
            check_in: row.check_in,
            check_out: row.check_out,
            total_price: row.total_price,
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
    room_type:
      row.room_type_id === null
        ? null
        : { id: row.room_type_id, name: row.room_type_name },
  };
}
