"use client";

import { useState } from "react";
import { IconCheck, IconX } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

const PRESET_AMENITIES = [
  "WiFi",
  "AC",
  "TV",
  "Breakfast Included",
  "Mini Bar",
  "Balcony",
  "Safe Deposit",
  "Work Desk",
  "Hot Shower",
];

const MAX_AMENITIES = 20;
const MAX_AMENITY_LENGTH = 50;

interface AmenitiesFieldProps {
  value: string[];
  onChange: (value: string[]) => void;
  error?: string;
}

export function AmenitiesField({
  value,
  onChange,
  error,
}: AmenitiesFieldProps) {
  const [customAmenity, setCustomAmenity] = useState("");

  function togglePresetAmenity(preset: string) {
    if (value.includes(preset)) {
      onChange(value.filter((amenity) => amenity !== preset));
      return;
    }
    if (value.length >= MAX_AMENITIES) return;
    onChange([...value, preset]);
  }

  function handleAddCustomAmenity() {
    const trimmed = customAmenity.trim();
    if (!trimmed) return;
    if (trimmed.length > MAX_AMENITY_LENGTH) return;
    if (value.length >= MAX_AMENITIES) return;
    if (!value.includes(trimmed)) {
      onChange([...value, trimmed]);
    }
    setCustomAmenity("");
  }

  function handleRemoveAmenity(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <FieldSet>
      <FieldLegend>
        Amenities
        <p className="text-xs text-muted-foreground font-normal mt-0.5">
          Features and services included in this room type.
        </p>
      </FieldLegend>
      <Separator className="my-3" />

      <Field data-invalid={!!error}>
        <FieldLabel>Select Presets</FieldLabel>
        <div className="flex flex-wrap gap-2 mb-3">
          {PRESET_AMENITIES.map((preset) => {
            const isSelected = value.includes(preset);
            return (
              <button
                key={preset}
                type="button"
                onClick={() => togglePresetAmenity(preset)}
                className={
                  isSelected
                    ? "bg-primary/10 text-primary border border-primary/30 text-xs font-semibold px-3 py-1.5 rounded-full transition-colors flex items-center gap-1.5 cursor-pointer"
                    : "bg-muted/40 hover:bg-muted/80 text-muted-foreground border border-border/60 text-xs font-medium px-3 py-1.5 rounded-full transition-colors cursor-pointer"
                }
              >
                {isSelected && <IconCheck className="size-3.5 text-primary" />}
                {preset}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Input
            placeholder="Add custom amenity (e.g. Ocean View)..."
            value={customAmenity}
            onChange={(e) => setCustomAmenity(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCustomAmenity();
              }
            }}
            className="h-9 text-sm"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAddCustomAmenity}
            className="h-9 px-3 text-xs"
          >
            Add
          </Button>
        </div>

        {value.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {value.map((amenity, index) => (
              <span
                key={`${amenity}-${index}`}
                className="bg-accent text-accent-foreground border border-border/80 rounded-md text-xs font-medium px-2.5 py-1 flex items-center gap-1.5"
              >
                {amenity}
                <button
                  type="button"
                  onClick={() => handleRemoveAmenity(index)}
                  className="hover:text-destructive transition-colors cursor-pointer"
                  aria-label={`Remove ${amenity}`}
                >
                  <IconX className="size-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <FieldDescription>
          Select presets or enter custom amenities (up to 20 tags, max 50 chars
          each).
        </FieldDescription>
        <FieldError errors={[{ message: error }]} />
      </Field>
    </FieldSet>
  );
}
