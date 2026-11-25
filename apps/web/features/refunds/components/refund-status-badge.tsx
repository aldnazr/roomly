import { Badge } from "@/components/ui/badge";
import { cn, refundStatusMeta } from "@/lib/utils";

export function RefundStatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const meta = refundStatusMeta(status);
  return (
    <Badge variant={meta.variant} className={cn(className)}>
      {meta.label}
    </Badge>
  );
}
