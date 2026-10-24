"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ErrorState,
  MetricGridSkeleton,
} from "@/components/dashboard/state-panel";
import { useMoneyConfig } from "@/components/dashboard/shell";
import { api, ApiRequestError } from "@/lib/api/client";
import type { DashboardSummary } from "@/lib/api/types";
import { formatMinor } from "@/lib/formatters";

export default function OverviewPage() {
  const config = useMoneyConfig();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    setError("");
    api<DashboardSummary>("/api/v1/dashboard/summary")
      .then((response) => setSummary(response.data))
      .catch((reason) =>
        setError(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not load the overview.",
        ),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  const digits = config?.minorUnitDigits ?? 2;

  return (
    <section>
      <h1 className="text-2xl font-semibold">Overview</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        What still needs a decision, and what has already been paid.
      </p>
      <div className="mt-6">
        {loading ? <MetricGridSkeleton /> : null}
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {summary ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              title="Affiliates"
              value={String(summary.affiliateCount)}
              href="/affiliates"
            />
            <Metric
              title="Pending commissions"
              value={formatMinor(
                summary.pendingAmountMinor,
                summary.currency,
                digits,
              )}
              detail={`${summary.pendingCount} waiting for review`}
              href="/commissions?status=PENDING"
            />
            <Metric
              title="Approved, unpaid"
              value={formatMinor(
                summary.approvedAmountMinor,
                summary.currency,
                digits,
              )}
              detail={`${summary.approvedCount} ready for finance`}
              href="/payouts"
            />
            <Metric
              title="Paid"
              value={formatMinor(
                summary.paidAmountMinor,
                summary.currency,
                digits,
              )}
              detail={`${summary.paidPayouts} simulated payouts`}
              href="/commissions?status=PAID"
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Metric({
  title,
  value,
  detail,
  href,
}: {
  title: string;
  value: string;
  detail?: string;
  href: string;
}) {
  return (
    <Link href={href}>
      <Card className="h-full transition-colors hover:bg-muted/40">
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-semibold">{value}</p>
          {detail ? (
            <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
          ) : null}
        </CardContent>
      </Card>
    </Link>
  );
}
