"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DetailSkeleton, ErrorState } from "@/components/dashboard/state-panel";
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
import type { AffiliateRecord, CommissionRecord } from "@/lib/api/types";
import { formatDate, formatMinor } from "@/lib/formatters";

export default function AffiliateDetailPage() {
  const params = useParams<{ id: string }>();
  const config = useMoneyConfig();
  const [data, setData] = useState<{
    affiliate: AffiliateRecord;
    commissions: CommissionRecord[];
  } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    api<{ affiliate: AffiliateRecord; commissions: CommissionRecord[] }>(
      `/api/v1/affiliates/${params.id}`,
    )
      .then((response) => setData(response.data))
      .catch((reason) =>
        setError(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not load this affiliate.",
        ),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const digits = config?.minorUnitDigits ?? 2;

  return (
    <section>
      <Link
        href="/affiliates"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        Back to affiliates
      </Link>
      {loading ? <DetailSkeleton /> : null}
      {error ? (
        <div className="mt-6">
          <ErrorState message={error} onRetry={load} />
        </div>
      ) : null}
      {data ? (
        <>
          <h1 className="mt-3 text-2xl font-semibold">{data.affiliate.name}</h1>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd>{data.affiliate.email || "-"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Referral code</dt>
              <dd className="font-mono">{data.affiliate.referralCode}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted-foreground">Referral link</dt>
              <dd className="break-all">{data.affiliate.referralUrl}</dd>
            </div>
          </dl>
          <h2 className="mt-8 text-lg font-medium">Recent commissions</h2>
          {data.commissions.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No commissions yet.
            </p>
          ) : (
            <Table className="mt-3">
              <TableHeader>
                <TableRow>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Commission</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.commissions.map((commission) => (
                  <TableRow key={commission.id}>
                    <TableCell>{commission.externalOrderId || "-"}</TableCell>
                    <TableCell>
                      <StatusBadge status={commission.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {formatMinor(
                        commission.amountMinor,
                        commission.currency,
                        digits,
                      )}
                    </TableCell>
                    <TableCell>{formatDate(commission.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </>
      ) : null}
    </section>
  );
}
