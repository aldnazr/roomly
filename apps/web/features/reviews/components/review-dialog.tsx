"use client";

import { useState } from "react";
import { toast } from "sonner";
import { IconMessageStar } from "@tabler/icons-react";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { getApiErrorMessage, getApiErrorStatus } from "@/lib/utils";
import { useCreateReview } from "../use-review";
import { RatingInput } from "./rating-stars";

export function ReviewDialog({
  open,
  onOpenChange,
  reservationId,
  onSubmitted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reservationId: number | null;
  onSubmitted: (reservationId: number) => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const createReview = useCreateReview();

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setRating(0);
      setComment("");
      setRatingError(null);
      setCommentError(null);
      setError(null);
    }
    onOpenChange(next);
  };

  const handleSubmit = async () => {
    if (reservationId === null || !Number.isInteger(reservationId)) {
      setError("Pesanan tidak valid. Muat ulang halaman, lalu coba lagi.");
      return;
    }

    const trimmedComment = comment.trim();
    let invalid = false;

    if (rating < 1 || rating > 5) {
      setRatingError("Pilih rating 1 sampai 5.");
      invalid = true;
    } else {
      setRatingError(null);
    }

    if (!trimmedComment) {
      setCommentError("Tulis komentar sebelum mengirim ulasan.");
      invalid = true;
    } else {
      setCommentError(null);
    }

    if (invalid) return;

    setError(null);
    try {
      await createReview.mutateAsync({
        reservation_id: reservationId,
        rating,
        comment: trimmedComment,
      });
      toast.success("Ulasan terkirim");
      onSubmitted(reservationId);
      handleOpenChange(false);
    } catch (caught) {
      if (getApiErrorStatus(caught) === 409) {
        onSubmitted(reservationId);
        toast.info("Ulasan untuk pesanan ini sudah dikirim.");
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
            <IconMessageStar
              className="size-7"
              stroke={1.5}
              aria-hidden="true"
            />
          </AlertDialogMedia>
          <AlertDialogTitle>Beri ulasan</AlertDialogTitle>
          <AlertDialogDescription>
            Ulasan hanya bisa dikirim sekali setelah pesanan selesai. Ceritakan
            pengalaman menginap Anda.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <RatingInput
          value={rating}
          onChange={(next) => {
            setRating(next);
            if (ratingError) setRatingError(null);
          }}
          error={ratingError}
        />

        <Field data-invalid={!!commentError}>
          <FieldLabel htmlFor="review-comment">Komentar</FieldLabel>
          <Textarea
            id="review-comment"
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={1000}
            placeholder="Contoh: kamar bersih dan staf ramah"
            className="min-h-28 rounded-[1.25rem]"
            aria-invalid={!!commentError}
          />
          <FieldDescription>
            {comment.length} dari 1000 karakter
          </FieldDescription>
          <FieldError
            errors={commentError ? [{ message: commentError }] : undefined}
          />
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
            disabled={createReview.isPending}
          >
            {createReview.isPending ? "Mengirim..." : "Kirim ulasan"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
