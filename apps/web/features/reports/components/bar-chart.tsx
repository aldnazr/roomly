import { cn } from "@/lib/utils";
import type { ChartDatum } from "../utils";

export function BarChart({
  data,
  title,
  description,
  summary,
  valueLabel,
  className,
}: {
  data: ChartDatum[];
  title: string;
  description?: string;
  summary?: string;
  valueLabel: string;
  className?: string;
}) {
  const values = data.map((item) => item.value);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  const zeroBottom = ((0 - min) / span) * 100;

  return (
    <figure className={cn("flex flex-col gap-4", className)}>
      <figcaption className="flex flex-col gap-1">
        <p className="font-heading text-base font-medium">{title}</p>
        {description && (
          <p className="text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        )}
      </figcaption>

      {data.length === 0 ? (
        <p className="rounded-2xl bg-muted/40 px-4 py-10 text-center text-sm text-muted-foreground">
          Belum ada data pada rentang ini.
        </p>
      ) : (
        <>
          <div
            className="h-40 w-full overflow-hidden rounded-2xl bg-muted/30 p-3"
            aria-hidden="true"
          >
            <div className="relative h-full">
              <div
                className="absolute inset-x-0 border-t border-dashed border-border/70"
                style={{ bottom: `${zeroBottom}%` }}
              />
              <div className="flex h-full items-stretch gap-0.5">
                {data.map((item, index) => {
                  const bottom =
                    item.value >= 0
                      ? zeroBottom
                      : ((item.value - min) / span) * 100;
                  const height =
                    item.value === 0
                      ? "2px"
                      : `${(Math.abs(item.value) / span) * 100}%`;
                  return (
                    <div
                      key={`${item.label}-${index}`}
                      className="relative h-full min-w-0 flex-1"
                    >
                      <div
                        className={cn(
                          "absolute left-1/2 w-[70%] -translate-x-1/2",
                          item.value >= 0
                            ? "rounded-t-sm bg-chart-2"
                            : "rounded-b-sm bg-destructive/70",
                        )}
                        style={{ bottom: `${bottom}%`, height }}
                        title={`${item.label}: ${item.displayValue}`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {data.length <= 12 ? (
            <div className="flex gap-0.5" aria-hidden="true">
              {data.map((item, index) => (
                <div
                  key={`${item.label}-label-${index}`}
                  className="min-w-0 flex-1"
                >
                  <span className="block truncate text-center text-[10px] text-muted-foreground">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div
              className="flex justify-between text-[10px] text-muted-foreground"
              aria-hidden="true"
            >
              <span>{data[0]?.label}</span>
              <span>{data[data.length - 1]?.label}</span>
            </div>
          )}

          {summary && (
            <p className="text-sm leading-6 text-muted-foreground">{summary}</p>
          )}

          <table className="sr-only">
            <caption>{title}</caption>
            <thead>
              <tr>
                <th scope="col">Periode</th>
                <th scope="col">{valueLabel}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((item, index) => (
                <tr key={`${item.label}-row-${index}`}>
                  <th scope="row">{item.label}</th>
                  <td>{item.displayValue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </figure>
  );
}
