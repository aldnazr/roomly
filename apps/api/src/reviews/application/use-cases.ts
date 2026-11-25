import type { AuthUser } from "../../auth/middleware";
import type { Clock } from "../../shared/application/infrastructure-ports";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/domain/errors";
import type { AdminReviewFilters, CreateReviewInput } from "../schema";
import { toAdminReviewDTO, toReviewDTO } from "./mappers";
import type { ReviewRepository, ReviewReservation } from "./ports";

const DUPLICATE_REVIEW_MESSAGE = "A review already exists for this reservation";

function isDuplicateReviewError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("UNIQUE constraint failed: reviews.reservation_id");
}

export class ReviewService {
  constructor(
    private readonly repository: ReviewRepository,
    private readonly clock: Clock,
  ) {}

  private async assertOwner(reservation: ReviewReservation, user: AuthUser): Promise<void> {
    const email = await this.repository.getUserEmail(user.id);
    const guestEmail = await this.repository.getGuestEmail(reservation.guest_id);
    const isOwner =
      !!email &&
      !!guestEmail &&
      email.toLowerCase() === guestEmail.toLowerCase();
    if (!isOwner) throw new ForbiddenError("Access denied to this reservation");
  }

  async create(input: CreateReviewInput, user: AuthUser) {
    const reservation = await this.repository.getReservation(input.reservation_id);
    if (!reservation) throw new NotFoundError("Reservation not found");

    await this.assertOwner(reservation, user);

    if (reservation.status !== "checked_out") {
      throw new ConflictError("Review can only be submitted after check-out");
    }

    const nowIso = this.clock.now().toISOString();

    try {
      const review = await this.repository.create({
        reservationId: reservation.id,
        rating: input.rating,
        comment: input.comment ?? null,
        nowIso,
      });
      return toReviewDTO(review);
    } catch (error) {
      if (isDuplicateReviewError(error)) throw new ConflictError(DUPLICATE_REVIEW_MESSAGE);
      throw error;
    }
  }

  async listAdmin(filters: AdminReviewFilters) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const offset = (page - 1) * limit;

    const [total, rows, summary] = await Promise.all([
      this.repository.countAdmin(filters),
      this.repository.listAdmin(filters, limit, offset),
      this.repository.summarize(filters),
    ]);

    return {
      data: rows.map(toAdminReviewDTO),
      meta: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1,
        filters: {
          ...(filters.rating ? { rating: filters.rating } : {}),
          ...(filters.room_type_id ? { room_type_id: filters.room_type_id } : {}),
          ...(filters.hidden !== undefined ? { hidden: filters.hidden } : {}),
          ...(filters.start_date ? { start_date: filters.start_date } : {}),
          ...(filters.end_date ? { end_date: filters.end_date } : {}),
          page,
          limit,
        },
        summary: {
          count: summary.count,
          average_rating: Math.round(summary.average_rating * 100) / 100,
          distribution: {
            "1": summary.rating_1,
            "2": summary.rating_2,
            "3": summary.rating_3,
            "4": summary.rating_4,
            "5": summary.rating_5,
          },
        },
      },
    };
  }

  async updateHidden(id: number, hidden: boolean) {
    const updated = await this.repository.updateHidden(id, hidden, this.clock.now().toISOString());
    if (!updated) throw new NotFoundError("Review not found");
    return toReviewDTO(updated);
  }
}
