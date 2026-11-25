"use client";

import { useState } from "react";
import { differenceInCalendarDays, format } from "date-fns";
import { IconFilter } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DateRangePicker,
  type DateRange,
} from "@/components/date-range-picker";
import type { Room } from "@/features/room/types";
import type { ReportFilters } from "../types";

const ALL_ROOMS = "all";

export function ReportFiltersForm({
  defaultRange,
  roomTypes,
  onApply,
  isApplying = false,
}: {
  defaultRange: DateRange;
  roomTypes: Room[];
  onApply: (filters: ReportFilters) => void;
  isApplying?: boolean;
}) {
  const [range, setRange] = useState<DateRange | undefined>(defaultRange);
  const [roomType, setRoomType] = useState(ALL_ROOMS);
  const [error, setError] = useState<string | null>(null);

  const roomItems = [
    { label: "Semua tipe kamar", value: ALL_ROOMS },
    ...roomTypes.map((room) => ({ label: room.name, value: room.id })),
  ];

  const handleApply = () => {
    if (!range?.from || !range.to) {
      setError("Pilih tanggal mulai dan tanggal akhir laporan.");
      return;
    }

    const days = differenceInCalendarDays(range.to, range.from) + 1;
    if (days > 366) {
      setError("Rentang laporan maksimal 366 hari.");
      return;
    }

    setError(null);
    onApply({
      start_date: format(range.from, "yyyy-MM-dd"),
      end_date: format(range.to, "yyyy-MM-dd"),
      room_type_id: roomType === ALL_ROOMS ? undefined : roomType,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end">
        <Field data-invalid={!!error}>
          <FieldLabel htmlFor="report-range">Rentang tanggal</FieldLabel>
          <DateRangePicker
            id="report-range"
            value={range}
            onChange={(next) => {
              setRange(next);
              if (error) setError(null);
            }}
            placeholder="Pilih rentang laporan"
            invalid={!!error}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="report-room-type">Tipe kamar</FieldLabel>
          <Select
            value={roomType}
            onValueChange={(value) => setRoomType(value ?? ALL_ROOMS)}
            items={roomItems}
          >
            <SelectTrigger
              id="report-room-type"
              className="h-11 w-full rounded-2xl px-4"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {roomItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Button
          className="h-11 rounded-full px-5"
          onClick={handleApply}
          disabled={isApplying}
        >
          <IconFilter
            data-icon="inline-start"
            stroke={1.5}
            aria-hidden="true"
          />
          Terapkan filter
        </Button>
      </div>

      <FieldError errors={error ? [{ message: error }] : undefined} />

      <p className="text-xs text-muted-foreground">
        Tanggal laporan mengikuti UTC.
      </p>
    </div>
  );
}
