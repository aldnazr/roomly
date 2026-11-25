import { SystemClock } from "../infrastructure/clock";
import type { AuthUser } from "../auth/middleware";
import type { AdminReviewFilters, CreateReviewInput } from "./schema";
import { ReviewService } from "./application/use-cases";
import { LibsqlReviewRepository } from "./infrastructure/review-repository";

const service = new ReviewService(new LibsqlReviewRepository(), new SystemClock());

export function createReview(input: CreateReviewInput, user: AuthUser) {
  return service.create(input, user);
}

export function listAdminReviews(filters: AdminReviewFilters) {
  return service.listAdmin(filters);
}

export function updateReviewHidden(id: number, hidden: boolean) {
  return service.updateHidden(id, hidden);
}
