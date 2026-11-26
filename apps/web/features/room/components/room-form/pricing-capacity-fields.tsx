"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Separator } from "@/components/ui/separator";

import type { RoomCreateInput } from "../../schema";

interface PricingCapacityFieldsProps {
  register: UseFormRegister<RoomCreateInput>;
  errors: FieldErrors<RoomCreateInput>;
  formattedPrice: string | null;
}

export function PricingCapacityFields({
  register,
  errors,
  formattedPrice,
}: PricingCapacityFieldsProps) {
  return (
    <FieldSet>
      <FieldLegend>
        Pricing &amp; Capacity
        <p className="text-xs text-muted-foreground font-normal mt-0.5">
          Base rate and guest limit configuration.
        </p>
      </FieldLegend>
      <Separator className="my-3" />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
        <Field data-invalid={!!errors.basePrice}>
          <FieldLabel htmlFor="basePrice">
            Base Price Per Night{" "}
            <span className="text-destructive ml-0.5">*</span>
          </FieldLabel>
          <div
            className="flex items-center rounded-md border border-input bg-input/30 overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 transition-colors data-[invalid=true]:border-destructive"
            data-invalid={!!errors.basePrice}
          >
            <span className="bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground border-r border-input flex items-center select-none h-9">
              Rp
            </span>
            <input
              type="number"
              id="basePrice"
              min="0"
              max="100000000"
              step="1000"
              placeholder="750000"
              aria-invalid={!!errors.basePrice}
              className="w-full bg-transparent px-3 py-1.5 text-sm font-mono focus:outline-none h-9 text-foreground"
              {...register("basePrice", { valueAsNumber: true })}
            />
          </div>
          {formattedPrice && (
            <p className="text-xs text-muted-foreground mt-1.5 font-sans flex items-center gap-1">
              {formattedPrice}
            </p>
          )}
          <FieldError errors={[{ message: errors.basePrice?.message }]} />
        </Field>

        <Field data-invalid={!!errors.capacity}>
          <FieldLabel htmlFor="capacity">
            Guest Capacity <span className="text-destructive ml-0.5">*</span>
          </FieldLabel>
          <div
            className="flex items-center rounded-md border border-input bg-input/30 overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 transition-colors data-[invalid=true]:border-destructive"
            data-invalid={!!errors.capacity}
          >
            <input
              type="number"
              id="capacity"
              min="1"
              max="20"
              placeholder="2"
              aria-invalid={!!errors.capacity}
              className="w-full bg-transparent px-3 py-1.5 text-sm font-medium focus:outline-none h-9 text-foreground"
              {...register("capacity", { valueAsNumber: true })}
            />
            <span className="bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground border-l border-input flex items-center select-none h-9">
              guests
            </span>
          </div>
          <FieldDescription>Maximum occupancy (1–20 guests).</FieldDescription>
          <FieldError errors={[{ message: errors.capacity?.message }]} />
        </Field>

        <Field data-invalid={!!errors.totalRooms}>
          <FieldLabel htmlFor="totalRooms">Total Rooms (Units)</FieldLabel>
          <div
            className="flex items-center rounded-md border border-input bg-input/30 overflow-hidden focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 transition-colors data-[invalid=true]:border-destructive"
            data-invalid={!!errors.totalRooms}
          >
            <input
              type="number"
              id="totalRooms"
              min="0"
              max="10000"
              placeholder="0"
              aria-invalid={!!errors.totalRooms}
              className="w-full bg-transparent px-3 py-1.5 text-sm font-medium focus:outline-none h-9 text-foreground"
              {...register("totalRooms", { valueAsNumber: true })}
            />
            <span className="bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground border-l border-input flex items-center select-none h-9">
              units
            </span>
          </div>
          <FieldDescription>
            Number of physical units for this room type.
          </FieldDescription>
          <FieldError errors={[{ message: errors.totalRooms?.message }]} />
        </Field>
      </div>
    </FieldSet>
  );
}
