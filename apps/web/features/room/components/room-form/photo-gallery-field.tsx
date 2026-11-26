"use client";

import { useState } from "react";
import { IconPhoto, IconPlus, IconTrash } from "@tabler/icons-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

const MAX_PHOTOS = 10;

interface PhotoGalleryFieldProps {
  value: string[];
  onChange: (value: string[]) => void;
  error?: string;
}

export function PhotoGalleryField({
  value,
  onChange,
  error,
}: PhotoGalleryFieldProps) {
  const [photoUrlInput, setPhotoUrlInput] = useState("");
  const [photoInputError, setPhotoInputError] = useState<string | null>(null);

  function handleAddPhoto() {
    setPhotoInputError(null);
    const trimmed = photoUrlInput.trim();
    if (!trimmed) return;

    const urlResult = z.string().url("Must be a valid URL").safeParse(trimmed);
    if (!urlResult.success) {
      setPhotoInputError(
        "Please enter a valid URL starting with http:// or https://",
      );
      return;
    }

    if (value.length >= MAX_PHOTOS) {
      setPhotoInputError("Maximum 10 photos allowed");
      return;
    }

    if (value.includes(trimmed)) {
      setPhotoInputError("This photo URL is already added");
      return;
    }

    onChange([...value, trimmed]);
    setPhotoUrlInput("");
  }

  function handleRemovePhoto(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  return (
    <FieldSet>
      <FieldLegend>
        Photo Gallery
        <p className="text-xs text-muted-foreground font-normal mt-0.5">
          High-quality image URLs showcasing room interior and bathroom.
        </p>
      </FieldLegend>
      <Separator className="my-3" />

      <Field data-invalid={!!error || !!photoInputError}>
        <div className="flex items-center gap-2">
          <Input
            type="url"
            placeholder="https://images.unsplash.com/photo-..."
            value={photoUrlInput}
            onChange={(e) => {
              setPhotoUrlInput(e.target.value);
              if (photoInputError) setPhotoInputError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddPhoto();
              }
            }}
            className="h-9 font-mono text-sm"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddPhoto}
            className="h-9 px-4 text-xs font-medium flex items-center gap-1 shrink-0"
          >
            <IconPlus className="size-4" />
            Add Photo
          </Button>
        </div>

        {photoInputError && (
          <p className="text-xs font-medium text-destructive mt-1">
            {photoInputError}
          </p>
        )}

        {value.length === 0 ? (
          <div className="border border-dashed border-border/80 rounded-lg p-6 text-center bg-muted/20 flex flex-col items-center justify-center gap-2 mt-4">
            <IconPhoto className="size-8 text-muted-foreground/60" />
            <p className="text-xs text-muted-foreground font-medium">
              No photo URLs added yet. Add image links above to preview gallery.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mt-4">
            {value.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="aspect-16/10 relative rounded-lg overflow-hidden border border-border bg-muted/30 group"
              >
                <img
                  src={url}
                  alt={`Room photo ${idx + 1}`}
                  className="object-cover w-full h-full transition-transform duration-200 group-hover:scale-105"
                />
                {idx === 0 && (
                  <span className="absolute top-2 left-2 text-[10px] px-2 py-0.5 font-medium bg-background/80 backdrop-blur-xs rounded-md shadow-xs">
                    Cover
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => handleRemovePhoto(idx)}
                  className="absolute top-2 right-2 p-1.5 rounded-md bg-destructive text-destructive-foreground opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                  aria-label="Remove photo"
                >
                  <IconTrash className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <FieldDescription>
          Provide up to 10 valid image URLs (http:// or https://). First image
          serves as room cover.
        </FieldDescription>
        <FieldError errors={[{ message: error }]} />
      </Field>
      <Separator />
    </FieldSet>
  );
}
