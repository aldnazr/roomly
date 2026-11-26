"use client";

import { Suspense, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";

import { BackButton } from "@/components/back-button";
import { Card } from "@/components/ui/card";

import { RoomCreateInput, roomCreateSchema } from "@/features/room/schema";
import { RoomNotFound } from "@/features/room/components/room-detail";
import { HeroSection } from "@/features/room/components/room-form/hero-section";
import { RoomFormActions } from "@/features/room/components/room-form/form-actions";
import { RoomFormFields } from "@/features/room/components/room-form/room-form-fields";
import { isRoomId } from "@/features/room/room-id";
import {
  useCreateRoom,
  useUpdateRoom,
  useRoomDetail,
} from "@/features/room/use-room";
import { RoomCreateUpdatePayload } from "@/features/room/types";

export default function RoomCreatePage() {
  return (
    <Suspense fallback={null}>
      <RoomCreate />
    </Suspense>
  );
}

export function RoomCreate({ roomId }: { roomId?: string } = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = roomId || searchParams.get("id") || searchParams.get("roomId");
  const isEdit = !!editId;
  const knownRoom = isRoomId(editId);
  const knownRoomId = knownRoom ? (editId ?? "") : "";
  const createRoom = useCreateRoom();
  const updateRoom = useUpdateRoom(knownRoomId);
  const { data: roomData, isLoading: roomLoading } = useRoomDetail(knownRoomId);

  const filledRef = useRef<string | null>(null);

  const form = useForm<RoomCreateInput>({
    resolver: zodResolver(roomCreateSchema),
    defaultValues: {
      roomName: "",
      capacity: 2,
      basePrice: 750000,
      description: "",
      amenities: [],
      photos: [],
      totalRooms: 0,
    },
  });

  const {
    handleSubmit,
    reset,
    control,
    formState: { isSubmitting },
  } = form;

  const watchBasePrice = useWatch({ control, name: "basePrice" });
  const watchRoomName = useWatch({ control, name: "roomName" });

  useEffect(() => {
    const room = roomData?.data;
    if (!room || !editId) return;
    if (filledRef.current === editId) return;
    filledRef.current = editId;
    reset({
      roomName: room.name ?? "",
      capacity: room.capacity ?? 2,
      basePrice: room.base_price ?? 0,
      description: room.description ?? "",
      amenities: room.amenities ?? [],
      totalRooms: room.total_rooms ?? 0,
      photos: (room.photos ?? [])
        .map((p: any) => (typeof p === "string" ? p : p?.url))
        .filter((u: any): u is string => Boolean(u)),
    });
  }, [roomData, editId, reset]);

  if (isEdit && !knownRoom) {
    return (
      <div className="mx-auto max-w-3xl">
        <BackButton href="/room" text="Back to rooms" />
        <div className="mt-4">
          <RoomNotFound />
        </div>
      </div>
    );
  }

  const formattedPrice =
    typeof watchBasePrice === "number" &&
    !isNaN(watchBasePrice) &&
    watchBasePrice > 0
      ? new Intl.NumberFormat("id-ID", {
          style: "currency",
          currency: "IDR",
          maximumFractionDigits: 0,
        }).format(watchBasePrice) + " / night"
      : null;

  async function onSubmit(data: RoomCreateInput) {
    const payload: RoomCreateUpdatePayload = {
      name: data.roomName,
      capacity: Number(data.capacity),
      base_price: Number(data.basePrice),
      description: data.description?.trim() || undefined,
      amenities: data.amenities || [],
      photos: data.photos || [],
      total_rooms: Number(data.totalRooms),
    };

    try {
      if (isEdit && editId) {
        await toast.promise(updateRoom.mutateAsync(payload), {
          loading: "Updating room type...",
          success: `${data.roomName} updated successfully.`,
          error: "Could not update room type.",
        });
      } else {
        await toast.promise(createRoom.mutateAsync(payload), {
          loading: "Creating room type...",
          success: `${data.roomName} created successfully.`,
          error: "Could not create room type.",
        });
      }
      router.push("/room");
    } catch {
      // Error handled by toast.promise
    }
  }

  return (
    <FormProvider {...form}>
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <HeroSection
          href={isEdit ? `/room/${editId}` : "/room"}
          title={isEdit ? "Back to room" : "Back to rooms"}
          isEdit={isEdit}
          roomName={watchRoomName}
          priceLabel={formattedPrice}
        />

        <Card className="animate-in fade-in slide-in-from-bottom-4 animation-duration-[800ms] fill-mode-[both] [animation-timing-function:cubic-bezier(0.32,0.72,0,1)]">
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="flex flex-col gap-8"
          >
            <RoomFormFields formattedPrice={formattedPrice} />

            <RoomFormActions
              isEdit={isEdit}
              isPending={createRoom.isPending || updateRoom.isPending}
              isSubmitting={isSubmitting}
              isLoading={roomLoading}
              onCancel={() => router.push("/room")}
            />
          </form>
        </Card>
      </div>
    </FormProvider>
  );
}
