import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  countNights,
  formatDate,
  formatRupiah,
  paymentStatusMeta,
  reservationStatusMeta,
} from "@/lib/utils";
import { RefundStatusBadge } from "./refund-status-badge";
import type { AdminRefund } from "../types";

function paymentLabel(refund: AdminRefund): string {
  if (!refund.payment) return "Belum ada";
  return [refund.payment.method, refund.payment.bank]
    .filter((part): part is string => Boolean(part))
    .map((part) => part.toUpperCase())
    .join(" ");
}

export function AdminRefundTable({
  refunds,
  onApprove,
  onReject,
}: {
  refunds: AdminRefund[];
  onApprove: (refund: AdminRefund) => void;
  onReject: (refund: AdminRefund) => void;
}) {
  return (
    <Table className="min-w-280">
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead>Refund</TableHead>
          <TableHead>Tamu</TableHead>
          <TableHead>Reservasi</TableHead>
          <TableHead>Pembayaran</TableHead>
          <TableHead>Alasan</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Tindakan</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {refunds.map((refund) => {
          const reservation = refund.reservation;
          const reservationStatus = reservation
            ? reservationStatusMeta(reservation.status)
            : null;
          const paymentStatus = refund.payment
            ? paymentStatusMeta(refund.payment.status)
            : null;
          const nights =
            reservation != null
              ? countNights(reservation.check_in, reservation.check_out)
              : 0;

          return (
            <TableRow key={refund.id} className="align-top">
              <TableCell className="align-top">
                <p className="font-mono text-xs font-medium">
                  #{refund.id.slice(0, 8)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatDate(refund.created_at, "dd MMM yyyy, HH:mm")}
                </p>
                <p className="mt-2 font-medium tabular-nums">
                  {formatRupiah(refund.amount)}
                </p>
              </TableCell>
              <TableCell className="align-top">
                <p className="max-w-44 truncate font-medium">
                  {refund.guest?.name ?? "-"}
                </p>
                <p className="mt-1 max-w-44 truncate text-xs text-muted-foreground">
                  {refund.guest?.email ?? "-"}
                </p>
              </TableCell>
              <TableCell className="align-top">
                <p className="font-medium">
                  {reservation?.room_type?.name ?? "-"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  #{refund.reservation_id}
                  {reservation
                    ? ` · ${formatDate(reservation.check_in)} sampai ${formatDate(reservation.check_out)}`
                    : ""}
                </p>
                {reservation && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {nights} malam
                  </p>
                )}
                {reservationStatus && (
                  <Badge variant={reservationStatus.variant} className="mt-2">
                    {reservationStatus.label}
                  </Badge>
                )}
              </TableCell>
              <TableCell className="align-top">
                <p className="font-mono text-xs text-muted-foreground">
                  {paymentLabel(refund)}
                </p>
                {refund.payment && (
                  <p className="mt-1 text-sm font-medium tabular-nums">
                    {formatRupiah(refund.payment.amount)}
                  </p>
                )}
                {paymentStatus && (
                  <Badge variant={paymentStatus.variant} className="mt-2">
                    {paymentStatus.label}
                  </Badge>
                )}
                {refund.payment?.paid_at && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Lunas {formatDate(refund.payment.paid_at)}
                  </p>
                )}
              </TableCell>
              <TableCell className="max-w-56 align-top whitespace-normal">
                <p className="text-sm leading-5">{refund.reason ?? "-"}</p>
              </TableCell>
              <TableCell className="align-top">
                <RefundStatusBadge status={refund.status} />
                {refund.status !== "pending" && (
                  <div className="mt-2 flex max-w-48 flex-col gap-1 text-xs text-muted-foreground">
                    <span>
                      {refund.reviewed_by?.name ?? "Sistem"}
                      {refund.reviewed_at
                        ? ` · ${formatDate(refund.reviewed_at, "dd MMM yyyy, HH:mm")}`
                        : ""}
                    </span>
                    {refund.review_note && (
                      <span className="whitespace-normal leading-5">
                        {refund.review_note}
                      </span>
                    )}
                  </div>
                )}
              </TableCell>
              <TableCell className="align-top text-right">
                {refund.status === "pending" ? (
                  <div className="flex flex-col items-end gap-2">
                    <Button
                      className="h-11 w-full rounded-full px-4 sm:w-auto"
                      onClick={() => onApprove(refund)}
                    >
                      Setujui
                    </Button>
                    <Button
                      variant="destructive"
                      className="h-11 w-full rounded-full px-4 sm:w-auto"
                      onClick={() => onReject(refund)}
                    >
                      Tolak
                    </Button>
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground">
                    Sudah diproses
                  </span>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
