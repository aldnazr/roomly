"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

import type { RoomCreateInput } from "../../schema";

interface BasicInfoFieldsProps {
  register: UseFormRegister<RoomCreateInput>;
  errors: FieldErrors<RoomCreateInput>;
}

export function BasicInfoFields({ register, errors }: BasicInfoFieldsProps) {
  return (
    <div className="flex flex-col gap-6">
      <Field data-invalid={!!errors.roomName}>
        <FieldLabel htmlFor="roomName">
          Room Type Name <span className="text-destructive ml-0.5">*</span>
        </FieldLabel>
        <Input
          id="roomName"
          placeholder="e.g. Deluxe Ocean Suite"
          aria-invalid={!!errors.roomName}
          {...register("roomName")}
        />
        <FieldDescription>
          Clear, descriptive category name (1–100 characters).
        </FieldDescription>
        <FieldError errors={[{ message: errors.roomName?.message }]} />
      </Field>

      <Field data-invalid={!!errors.description}>
        <FieldLabel htmlFor="description">
          Description{" "}
          <span className="text-xs text-muted-foreground font-normal ml-1.5">
            (Optional)
          </span>
        </FieldLabel>
        <Textarea
          id="description"
          rows={3}
          placeholder="Detailed description of room layout, bed type, view, and unique features..."
          aria-invalid={!!errors.description}
          {...register("description")}
        />
        <FieldDescription>
          Highlight key features for guests (max 1,000 characters).
        </FieldDescription>
        <FieldError errors={[{ message: errors.description?.message }]} />
      </Field>
    </div>
  );
}
