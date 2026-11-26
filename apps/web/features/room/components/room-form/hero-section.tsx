"use client";

import Link from "next/link";
import { IconArrowLeft, IconBed } from "@tabler/icons-react";

import { HeroSection as PageHeroSection } from "@/components/hero-section";
import { Button } from "@/components/ui/button";

interface HeroSectionProps {
  href: string;
  title: string;
  isEdit: boolean;
  roomName?: string;
  priceLabel?: string | null;
}

export function HeroSection({
  href,
  title,
  isEdit,
  roomName,
  priceLabel,
}: HeroSectionProps) {
  return (
    <PageHeroSection
      glowClassName="-right-16 -top-28"
      leftChildren={
        <>
          <Button
            variant="ghost"
            size="sm"
            render={<Link href={href} />}
            nativeButton={false}
            title={title}
            className="-ml-3 mb-5"
          >
            <IconArrowLeft data-icon="inline-start" aria-hidden="true" />
            {title}
          </Button>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            Room inventory
          </p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            {isEdit ? "Update Room Type" : "Create Room"}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">
            {isEdit
              ? "Update this room type's details, pricing, amenities, and photos."
              : "Define a new category of accommodation including base pricing, capacity, amenities, and photo gallery."}
          </p>
        </>
      }
      rightChildren={
        <div className="flex items-center gap-3 rounded-3xl bg-muted/60 p-3 pr-5 ring-1 ring-foreground/5 md:min-w-64">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-card text-primary ring-1 ring-foreground/5">
            <IconBed className="size-5" stroke={1.5} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {roomName || (isEdit ? "Room type" : "New room type")}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {priceLabel ?? "No price set"}
            </p>
          </div>
        </div>
      }
    />
  );
}
