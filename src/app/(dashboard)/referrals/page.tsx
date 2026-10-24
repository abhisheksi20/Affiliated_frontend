"use client";

import { useEffect, useState } from "react";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-panel";
import { useMoneyConfig } from "@/components/dashboard/shell";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiRequestError } from "@/lib/api/client";
import type { ReferralRecord } from "@/lib/api/types";
import { formatDate, formatMinor } from "@/lib/formatters";

export default function ReferralsPage() {
  const config = useMoneyConfig();
  const [rows, setRows] = useState<ReferralRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    api<ReferralRecord[]>("/api/v1/referrals?limit=50")
      .then((response) => setRows(response.data))
      .catch((reason) =>
        setError(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not load referrals.",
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
      <h1 className="text-2xl font-semibold">Referrals</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Orders attributed to an affiliate code. Each order creates one
        commission.
      </p>
      <div className="mt-6">
        {loading ? <TableSkeleton columns={5} /> : null}
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!loading && !error && rows.length === 0 ? (
          <EmptyState
            title="No referrals yet"
            body="Seed data or a recorded conversion will show up here."
          />
        ) : null}
        {!loading && !error && rows.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Affiliate</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="text-right">Order amount</TableHead>
                <TableHead>Recorded</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">
                    {row.externalOrderId}
                  </TableCell>
                  <TableCell>
                    {row.affiliate.name || row.affiliate.referralCode || "-"}
                  </TableCell>
                  <TableCell>{row.customerEmail || "-"}</TableCell>
                  <TableCell className="text-right">
                    {formatMinor(row.orderAmountMinor, row.currency, digits)}
                  </TableCell>
                  <TableCell>{formatDate(row.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </div>
    </section>
  );
}
