import { SystemClock } from "../infrastructure/clock";
import type { AuthUser } from "../auth/middleware";
import type {
  AdminRefundFilters,
  ApproveRefundInput,
  CreateRefundInput,
  RejectRefundInput,
} from "./schema";
import { RefundService } from "./application/use-cases";
import { LibsqlRefundRepository } from "./infrastructure/refund-repository";

const service = new RefundService(new LibsqlRefundRepository(), new SystemClock());

export function createRefund(input: CreateRefundInput, user: AuthUser) {
  return service.create(input, user);
}

export function listRefunds(user: AuthUser) {
  return service.list(user);
}

export function getRefund(id: string, user: AuthUser) {
  return service.get(id, user);
}

export function listAdminRefunds(filters: AdminRefundFilters) {
  return service.listAdmin(filters);
}

export function approveRefund(id: string, input: ApproveRefundInput, user: AuthUser) {
  return service.approve(id, input, user);
}

export function rejectRefund(id: string, input: RejectRefundInput, user: AuthUser) {
  return service.reject(id, input, user);
}
