import { IconStar } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function RatingStars({
  value,
  className,
  size = "size-4",
}: {
  value: number;
  className?: string;
  size?: string;
}) {
  return (
    <span
      role="img"
      aria-label={`${value} dari 5`}
      className={cn("inline-flex items-center gap-0.5", className)}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <IconStar
          key={star}
          stroke={1.5}
          aria-hidden="true"
          className={cn(
            size,
            star <= value
              ? "fill-current text-primary"
              : "text-muted-foreground/40",
          )}
        />
      ))}
    </span>
  );
}

export function RatingInput({
  value,
  onChange,
  error,
}: {
  value: number;
  onChange: (value: number) => void;
  error?: string | null;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-medium">Rating</legend>
      <div className="flex flex-wrap gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Button
            key={star}
            type="button"
            size="icon"
            variant={star <= value ? "default" : "outline"}
            aria-pressed={star === value}
            aria-label={`${star} dari 5`}
            className="size-11 rounded-full"
            onClick={() => onChange(star)}
          >
            <IconStar
              stroke={1.5}
              aria-hidden="true"
              className={cn("size-5", star <= value && "fill-current")}
            />
          </Button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}
