"use client";

import { Button } from "@/components/ui/button";
import { CardFooter } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";

interface RoomFormActionsProps {
  isEdit: boolean;
  isPending: boolean;
  isSubmitting: boolean;
  isLoading: boolean;
  onCancel: () => void;
}

export function RoomFormActions({
  isEdit,
  isPending,
  isSubmitting,
  isLoading,
  onCancel,
}: RoomFormActionsProps) {
  const busy = isPending || isSubmitting;

  return (
    <CardFooter className="justify-end">
      <div className="flex w-full flex-col-reverse items-stretch gap-3 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={busy || (isEdit && isLoading)}
          className="px-5 font-semibold"
        >
          {busy ? (
            <>
              <Spinner className="size-4 mr-2" />
              {isEdit ? "Updating Room Type..." : "Creating Room Type..."}
            </>
          ) : isEdit ? (
            "Update Room Type"
          ) : (
            "Create Room Type"
          )}
        </Button>
      </div>
    </CardFooter>
  );
}
