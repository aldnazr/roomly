"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IconReceiptRefund } from "@tabler/icons-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import {
  formatDate,
  formatRupiah,
  getApiErrorMessage,
  getApiErrorStatus,
} from "@/lib/utils";
import { refundKeys, useReviewRefund } from "../use-refund";
import type { AdminRefund } from "../types";

export type RefundReviewMode = "approve" | "reject";

export function AdminRefundReviewDialog({
  refund,
  mode,
  open,
  onOpenChange,
  onReviewed,
}: {
  refund: AdminRefund | null;
  mode: RefundReviewMode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReviewed?: () => void;
}) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const reviewRefund = useReviewRefund();
  const queryClient = useQueryClient();
  const isReject = mode === "reject";

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setText("");
      setError(null);
    }
    onOpenChange(next);
  };

  const handleSubmit = async () => {
    if (!refund) return;

    if (isReject && !text.trim()) {
      setError("Alasan penolakan wajib diisi.");
      return;
    }

    setError(null);
    try {
      await reviewRefund.mutateAsync({
        id: refund.id,
        mode,
        text: text.trim() || undefined,
      });
      toast.success(isReject ? "Refund ditolak" : "Refund disetujui");
      onReviewed?.();
      handleOpenChange(false);
    } catch (caught) {
      if (getApiErrorStatus(caught) === 409) {
        toast.error("Refund ini sudah diproses sebelumnya.");
        queryClient.invalidateQueries({ queryKey: refundKeys.all });
        handleOpenChange(false);
        return;
      }
      setError(getApiErrorMessage(caught));
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogContent className="w-[calc(100%-1.5rem)]">
        <AlertDialogHeader>
          <AlertDialogMedia>
            <IconReceiptRefund
              className="size-7"
              stroke={1.5}
              aria-hidden="true"
            />
          </AlertDialogMedia>
          <AlertDialogTitle>
            {isReject ? "Tolak refund" : "Setujui refund"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {isReject
              ? "Tulis alasan penolakan. Alasan ini akan tampil ke tamu."
              : "Menyetujui refund hanya mencatat keputusan. Tidak ada dana yang ditransfer otomatis."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {refund && (
          <div className="flex flex-col gap-1 rounded-[1.25rem] bg-muted/50 p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Tamu</span>
              <span className="truncate font-medium">
                {refund.guest?.name ?? "-"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Pesanan</span>
              <span className="font-mono text-xs">
                #{refund.reservation_id}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Nominal</span>
              <span className="font-medium tabular-nums">
                {formatRupiah(refund.amount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Diajukan</span>
              <span>{formatDate(refund.created_at, "dd MMM yyyy, HH:mm")}</span>
            </div>
          </div>
        )}

        <Field>
          <FieldLabel htmlFor="refund-review-note">
            {isReject ? "Alasan penolakan" : "Catatan (opsional)"}
          </FieldLabel>
          <Textarea
            id="refund-review-note"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={500}
            placeholder={
              isReject
                ? "Contoh: pembayaran tidak ditemukan"
                : "Catatan untuk tamu (opsional)"
            }
            className="min-h-24 rounded-[1.25rem]"
          />
          <FieldDescription>{text.length} dari 500 karakter</FieldDescription>
        </Field>

        {error && (
          <p role="alert" className="text-sm leading-6 text-destructive">
            {error}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-full">Batal</AlertDialogCancel>
          <AlertDialogAction
            variant={isReject ? "destructive" : "default"}
            className="rounded-full"
            onClick={handleSubmit}
            disabled={reviewRefund.isPending}
          >
            {reviewRefund.isPending
              ? "Memproses..."
              : isReject
                ? "Tolak refund"
                : "Setujui refund"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
