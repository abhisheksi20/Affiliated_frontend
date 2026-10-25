export function formatMinor(
  amountMinor: number,
  currency: string,
  minorUnitDigits = 2,
) {
  const major = amountMinor / 10 ** minorUnitDigits;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: minorUnitDigits,
    maximumFractionDigits: minorUnitDigits,
  }).format(major);
}

export function formatDate(value: string | null | undefined) {
  if (!value) {
    return "-";
  }
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function statusLabel(status: string) {
  const labels: Record<string, string> = {
    PENDING: "Pending",
    APPROVED: "Approved",
    IN_PAYOUT: "In payout",
    PAID: "Paid",
    REJECTED: "Rejected",
    PROCESSING: "Processing",
    DRAFT: "Draft",
    PUBLISHED: "Published",
    PAUSED: "Paused",
    ENDED: "Ended",
    ARCHIVED: "Archived",
  };
  return labels[status] || status;
}
