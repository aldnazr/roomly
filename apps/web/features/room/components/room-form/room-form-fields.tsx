"use client";

import { useFormContext, useWatch } from "react-hook-form";

import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import type { RoomCreateInput } from "../../schema";
import { AmenitiesField } from "./amenities-field";
import { BasicInfoFields } from "./basic-info-fields";
import { PhotoGalleryField } from "./photo-gallery-field";
import { PricingCapacityFields } from "./pricing-capacity-fields";

interface RoomFormFieldsProps {
  formattedPrice: string | null;
}

export function RoomFormFields({ formattedPrice }: RoomFormFieldsProps) {
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = useFormContext<RoomCreateInput>();

  const amenities = useWatch({ control, name: "amenities" }) ?? [];
  const photos = useWatch({ control, name: "photos" }) ?? [];

  return (
    <>
      <CardHeader>
        <CardTitle>Basic Information</CardTitle>
        <CardDescription className="text-xs text-muted-foreground font-normal mt-0.5">
          General details visible to guests during booking.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        <Separator />

        <BasicInfoFields register={register} errors={errors} />

        <PricingCapacityFields
          register={register}
          errors={errors}
          formattedPrice={formattedPrice}
        />

        <AmenitiesField
          value={amenities}
          onChange={(next) =>
            setValue("amenities", next, { shouldValidate: true })
          }
          error={errors.amenities?.message}
        />

        <PhotoGalleryField
          value={photos}
          onChange={(next) =>
            setValue("photos", next, { shouldValidate: true })
          }
          error={errors.photos?.message}
        />
      </CardContent>
    </>
  );
}
