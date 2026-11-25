"use client";

import { useState } from "react";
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
import { getApiErrorMessage } from "@/lib/utils";
import { useCreateRefund } from "../use-refund";

export function RefundRequestDialog({
  open,
  onOpenChange,
  reservationId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reservationId: number | null;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const createRefund = useCreateRefund();

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setReason("");
      setError(null);
    }
    onOpenChange(next);
  };

  const handleSubmit = async () => {
    if (reservationId === null || !Number.isInteger(reservationId)) {
      setError("Pesanan tidak valid. Muat ulang halaman, lalu coba lagi.");
      return;
    }

    setError(null);
    try {
      await createRefund.mutateAsync({
        reservation_id: reservationId,
        reason: reason.trim() || undefined,
      });
      toast.success("Permintaan refund terkirim");
      handleOpenChange(false);
    } catch (caught) {
      setError(
        getApiErrorMessage(caught, {
          409: "Refund tidak dapat diajukan. Pastikan reservasi sudah dibatalkan dan sudah dibayar.",
        }),
      );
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
          <AlertDialogTitle>Ajukan refund</AlertDialogTitle>
          <AlertDialogDescription>
            Nominal refund diambil dari pembayaran lunas terakhir. Tidak ada
            dana yang ditransfer otomatis.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <Field>
          <FieldLabel htmlFor="refund-reason">Alasan (opsional)</FieldLabel>
          <Textarea
            id="refund-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            placeholder="Contoh: rencana perjalanan berubah"
            className="min-h-24 rounded-[1.25rem]"
          />
          <FieldDescription>{reason.length} dari 500 karakter</FieldDescription>
        </Field>

        {error && (
          <p role="alert" className="text-sm leading-6 text-destructive">
            {error}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-full">Batal</AlertDialogCancel>
          <AlertDialogAction
            className="rounded-full"
            onClick={handleSubmit}
            disabled={createRefund.isPending}
          >
            {createRefund.isPending ? "Mengirim..." : "Kirim permintaan"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
