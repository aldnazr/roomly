"use client";

import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { addDays, differenceInCalendarDays, format } from "date-fns";
import { id as idLocale } from "date-fns/locale";
import { IconCalendar, IconX } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

export type { DateRange };

function formatRange(value?: DateRange): string {
  if (!value?.from) return "";
  const from = format(value.from, "dd MMM yyyy", { locale: idLocale });
  if (!value.to) return from;
  return `${from} sampai ${format(value.to, "dd MMM yyyy", { locale: idLocale })}`;
}

export function DateRangePicker({
  id,
  value,
  onChange,
  maxDays,
  placeholder = "Pilih rentang tanggal",
  className,
  disabled = false,
  invalid = false,
}: {
  id?: string;
  value?: DateRange;
  onChange: (range: DateRange | undefined) => void;
  maxDays?: number;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const label = formatRange(value);
  const days =
    value?.from && value.to
      ? differenceInCalendarDays(value.to, value.from) + 1
      : null;

  const handleSelect = (next: DateRange | undefined) => {
    let range = next;
    if (range?.from && range.to && maxDays) {
      const span = differenceInCalendarDays(range.to, range.from) + 1;
      if (span > maxDays) {
        range = { from: range.from, to: addDays(range.from, maxDays - 1) };
      }
    }
    onChange(range);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-invalid={invalid}
            className={cn(
              "h-11 w-full justify-start rounded-2xl px-4 font-normal",
              className,
            )}
          >
            <IconCalendar
              data-icon="inline-start"
              className="size-4"
              stroke={1.5}
              aria-hidden="true"
            />
            {label ? (
              <span className="truncate">{label}</span>
            ) : (
              <span className="truncate text-muted-foreground">
                {placeholder}
              </span>
            )}
          </Button>
        }
      />
      <PopoverContent
        className="w-auto max-w-[calc(100vw-2rem)] overflow-x-auto p-0"
        align="start"
      >
        <Calendar
          mode="range"
          selected={value}
          onSelect={handleSelect}
          defaultMonth={value?.from}
          numberOfMonths={isMobile ? 1 : 2}
          locale={idLocale}
          className="[--cell-size:--spacing(11)]"
        />
        <div className="flex items-center justify-between gap-3 border-t border-border/60 px-3 py-2">
          <p className="text-xs text-muted-foreground">
            {days
              ? `${days} hari dipilih`
              : maxDays
                ? `Maksimal ${maxDays} hari`
                : "Pilih tanggal mulai dan akhir"}
          </p>
          <Button
            type="button"
            variant="ghost"
            className="h-11 rounded-full px-3"
            onClick={() => {
              onChange(undefined);
              setOpen(false);
            }}
            disabled={!value?.from}
          >
            <IconX data-icon="inline-start" aria-hidden="true" />
            Hapus
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
