import type { ReactNode } from "react";
import { IconInbox, IconRefresh, type Icon } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DataEmpty({
  icon: StateIcon = IconInbox,
  title,
  description,
  children,
  className,
}: {
  icon?: Icon;
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-56 flex-col items-center justify-center gap-4 px-6 py-12 text-center",
        className,
      )}
    >
      <span className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-foreground/5">
        <StateIcon className="size-5" stroke={1.5} aria-hidden="true" />
      </span>
      <div className="flex max-w-sm flex-col gap-1">
        <p className="font-heading text-base font-medium">{title}</p>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function DataError({
  onRetry,
  title = "Data belum dapat dimuat",
  description = "Periksa koneksi server, lalu coba lagi.",
  compact = false,
  className,
}: {
  onRetry: () => void;
  title?: string;
  description?: string;
  compact?: boolean;
  className?: string;
}) {
  if (compact) {
    return (
      <div
        role="alert"
        className={cn(
          "flex flex-col gap-3 rounded-[1.5rem] border border-destructive/20 bg-destructive/5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between",
          className,
        )}
      >
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-medium text-destructive">{title}</p>
          <p className="text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
        <Button
          variant="outline"
          className="h-11 shrink-0 rounded-full px-4"
          onClick={onRetry}
        >
          <IconRefresh
            data-icon="inline-start"
            stroke={1.5}
            aria-hidden="true"
          />
          Coba lagi
        </Button>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        "flex min-h-56 flex-col items-center justify-center gap-4 px-6 py-12 text-center",
        className,
      )}
    >
      <div className="flex max-w-sm flex-col gap-1">
        <p className="font-heading text-base font-medium text-destructive">
          {title}
        </p>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      <Button variant="outline" className="rounded-full" onClick={onRetry}>
        <IconRefresh data-icon="inline-start" stroke={1.5} aria-hidden="true" />
        Coba lagi
      </Button>
    </div>
  );
}
