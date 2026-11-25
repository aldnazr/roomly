import type { AuthUser } from "../../auth/middleware";
import { newId } from "../../ids";
import type { Clock } from "../../shared/application/infrastructure-ports";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/domain/errors";
import type { CreateRefundInput } from "../schema";
import type { AdminRefundFilters, ApproveRefundInput, RejectRefundInput } from "../schema";
import { toAdminRefundDTO, toRefundDTO } from "./mappers";
import type { RefundRepository, RefundReservation } from "./ports";

const DUPLICATE_PAYMENT_MESSAGE = "A refund already exists for this payment";

function isDuplicatePaymentError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("UNIQUE constraint failed: refunds.payment_id");
}

export class RefundService {
  constructor(
    private readonly repository: RefundRepository,
    private readonly clock: Clock,
  ) {}

  private async assertOwner(reservation: RefundReservation, user: AuthUser): Promise<void> {
    const email = await this.repository.getUserEmail(user.id);
    const guestEmail = await this.repository.getGuestEmail(reservation.guest_id);
    const isOwner =
      !!email &&
      !!guestEmail &&
      email.toLowerCase() === guestEmail.toLowerCase();
    if (!isOwner) throw new ForbiddenError("Access denied to this reservation");
  }

  async create(input: CreateRefundInput, user: AuthUser) {
    const reservation = await this.repository.getReservation(input.reservation_id);
    if (!reservation) throw new NotFoundError("Reservation not found");

    await this.assertOwner(reservation, user);

    if (reservation.status !== "cancelled") {
      throw new ConflictError("Refund can only be requested for a cancelled reservation");
    }

    const payment = await this.repository.getLatestPaidPayment(reservation.id);
    if (!payment) {
      throw new ConflictError("Reservation does not have a paid payment");
    }

    const nowIso = this.clock.now().toISOString();

    try {
      const refund = await this.repository.create({
        id: newId(),
        reservationId: reservation.id,
        paymentId: payment.id,
        amount: payment.amount,
        reason: input.reason ?? null,
        requestedBy: user.id,
        nowIso,
      });
      return toRefundDTO(refund);
    } catch (error) {
      if (isDuplicatePaymentError(error)) throw new ConflictError(DUPLICATE_PAYMENT_MESSAGE);
      throw error;
    }
  }

  async list(user: AuthUser) {
    const email = await this.repository.getUserEmail(user.id);
    if (!email) return [];
    const rows = await this.repository.listByGuestEmail(email);
    return rows.map(toRefundDTO);
  }

  async get(id: string, user: AuthUser) {
    const refund = await this.repository.getById(id);
    if (!refund) throw new NotFoundError("Refund not found");

    const reservation = await this.repository.getReservation(refund.reservation_id);
    if (!reservation) throw new ForbiddenError("Access denied to this refund");

    await this.assertOwner(reservation, user);
    return toRefundDTO(refund);
  }

  async listAdmin(filters: AdminRefundFilters) {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const offset = (page - 1) * limit;

    const total = await this.repository.countAdmin(filters);
    const rows = await this.repository.listAdmin(filters, limit, offset);

    return {
      data: rows.map(toAdminRefundDTO),
      meta: {
        page,
        limit,
        total,
        total_pages: Math.ceil(total / limit) || 1,
        filters: {
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.reservation_id ? { reservation_id: filters.reservation_id } : {}),
          ...(filters.start_date ? { start_date: filters.start_date } : {}),
          ...(filters.end_date ? { end_date: filters.end_date } : {}),
          page,
          limit,
        },
      },
    };
  }

  async approve(id: string, input: ApproveRefundInput, user: AuthUser) {
    return this.review(id, "approved", input.note ?? null, user);
  }

  async reject(id: string, input: RejectRefundInput, user: AuthUser) {
    return this.review(id, "rejected", input.reason, user);
  }

  private async review(
    id: string,
    status: "approved" | "rejected",
    note: string | null,
    user: AuthUser,
  ) {
    const nowIso = this.clock.now().toISOString();
    const affected = await this.repository.review({
      id,
      status,
      reviewedBy: user.id,
      reviewedAt: nowIso,
      note,
      nowIso,
    });

    if (affected === 0) {
      const existing = await this.repository.getById(id);
      if (!existing) throw new NotFoundError("Refund not found");
      throw new ConflictError("Refund has already been reviewed");
    }

    const updated = await this.repository.getAdminById(id);
    if (!updated) throw new NotFoundError("Refund not found");
    return toAdminRefundDTO(updated);
  }
}
