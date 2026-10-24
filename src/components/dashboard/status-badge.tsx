import { Badge } from "@/components/ui/badge";
import { statusLabel } from "@/lib/formatters";

const variants: Record<
  string,
  "default" | "secondary" | "destructive" | "outline"
> = {
  PENDING: "secondary",
  APPROVED: "outline",
  IN_PAYOUT: "outline",
  PAID: "default",
  REJECTED: "destructive",
  PROCESSING: "secondary",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={variants[status] || "outline"}>{statusLabel(status)}</Badge>
  );
}
