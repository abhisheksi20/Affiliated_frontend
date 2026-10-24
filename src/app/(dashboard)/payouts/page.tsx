"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  EmptyState,
  ErrorState,
  PayoutSkeleton,
} from "@/components/dashboard/state-panel";
import { useMoneyConfig } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiRequestError } from "@/lib/api/client";
import type {
  AffiliateRecord,
  EligiblePayouts,
  PayoutRecord,
} from "@/lib/api/types";
import { canProcessPayouts, getSession } from "@/lib/auth/session";
import { formatDate, formatMinor } from "@/lib/formatters";

export default function PayoutsPage() {
  const config = useMoneyConfig();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [affiliates, setAffiliates] = useState<AffiliateRecord[]>([]);
  const [affiliateId, setAffiliateId] = useState("");
  const [eligible, setEligible] = useState<EligiblePayouts | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [history, setHistory] = useState<PayoutRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState("");

  function loadHistory() {
    return api<PayoutRecord[]>("/api/v1/payouts?limit=20").then((response) =>
      setHistory(response.data),
    );
  }

  function loadEligible(id: string) {
    if (!id) {
      setEligible(null);
      setSelected([]);
      return;
    }
    api<EligiblePayouts>(`/api/v1/payouts/eligible?affiliateId=${id}`)
      .then((response) => {
        setEligible(response.data);
        setSelected([]);
      })
      .catch((reason) =>
        toast.error(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not load payable commissions.",
        ),
      );
  }

  function load() {
    setLoading(true);
    setError("");
    Promise.all([
      api<AffiliateRecord[]>("/api/v1/affiliates?limit=100"),
      loadHistory(),
    ])
      .then(([affiliateResponse]) => setAffiliates(affiliateResponse.data))
      .catch((reason) =>
        setError(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not load payouts.",
        ),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const nextAllowed = canProcessPayouts(
      getSession()?.user.role || "AFFILIATE",
    );
    setAllowed(nextAllowed);
    if (nextAllowed) {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const digits = config?.minorUnitDigits ?? 2;
  const selectedRows = useMemo(
    () =>
      eligible?.commissions.filter((commission) =>
        selected.includes(commission.id),
      ) || [],
    [eligible, selected],
  );
  const selectedTotal = selectedRows.reduce(
    (sum, commission) => sum + commission.amountMinor,
    0,
  );
  const currency = eligible?.currency || config?.currency || "INR";

  async function submit() {
    setSubmitting(true);
    try {
      const response = await api<PayoutRecord>("/api/v1/payouts", {
        method: "POST",
        body: { affiliateId, commissionIds: selected, idempotencyKey },
      });
      toast.success(
        `Simulated payout recorded: ${formatMinor(response.data.totalAmountMinor, response.data.currency, digits)}`,
      );
      setConfirming(false);
      setSelected([]);
      loadEligible(affiliateId);
      await loadHistory();
    } catch (reason) {
      toast.error(
        reason instanceof ApiRequestError
          ? reason.message
          : "The payout could not be recorded.",
      );
      loadEligible(affiliateId);
      await loadHistory();
    } finally {
      setSubmitting(false);
    }
  }

  if (allowed === null) {
    return (
      <section>
        <PayoutSkeleton />
      </section>
    );
  }

  if (!allowed) {
    return (
      <section>
        <h1 className="text-2xl font-semibold">Payouts</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Only finance and admin accounts can record payouts.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">Payouts</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Pay approved commissions for one affiliate. This records a simulated
        payment. It does not move real money.
      </p>
      <div className="mt-6">
        {loading ? <PayoutSkeleton /> : null}
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!loading && !error ? (
          <div className="space-y-8">
            <div className="max-w-md space-y-2">
              <label className="text-sm font-medium" htmlFor="affiliate">
                Affiliate
              </label>
              <select
                id="affiliate"
                className="h-8 w-full rounded-lg border bg-background px-2 text-sm"
                value={affiliateId}
                onChange={(event) => {
                  setAffiliateId(event.target.value);
                  loadEligible(event.target.value);
                }}
              >
                <option value="">Choose an affiliate</option>
                {affiliates.map((affiliate) => (
                  <option key={affiliate.id} value={affiliate.id}>
                    {affiliate.name} | {affiliate.referralCode}
                  </option>
                ))}
              </select>
            </div>
            {affiliateId && eligible && eligible.commissions.length === 0 ? (
              <EmptyState
                title="Nothing is ready to pay"
                body="Approved commissions for this affiliate will appear here."
              />
            ) : null}
            {eligible && eligible.commissions.length > 0 ? (
              <div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10">
                        <span className="sr-only">Select</span>
                      </TableHead>
                      <TableHead>Order</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Commission</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {eligible.commissions.map((commission) => {
                      const checked = selected.includes(commission.id);
                      return (
                        <TableRow key={commission.id}>
                          <TableCell>
                            <Checkbox
                              checked={checked}
                              onCheckedChange={(value) => {
                                setSelected((current) =>
                                  value
                                    ? [...current, commission.id]
                                    : current.filter(
                                        (id) => id !== commission.id,
                                      ),
                                );
                              }}
                              aria-label={`Select commission ${commission.externalOrderId || commission.id}`}
                            />
                          </TableCell>
                          <TableCell className="font-mono text-xs">
                            {commission.externalOrderId || "-"}
                          </TableCell>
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
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm">
                    Selected total{" "}
                    {formatMinor(selectedTotal, currency, digits)} |{" "}
                    {selected.length}{" "}
                    {selected.length === 1 ? "commission" : "commissions"}
                  </p>
                  <Button
                    disabled={selected.length === 0}
                    onClick={() => {
                      setIdempotencyKey(crypto.randomUUID());
                      setConfirming(true);
                    }}
                  >
                    Review simulated payout
                  </Button>
                </div>
              </div>
            ) : null}
            <div>
              <h2 className="text-lg font-medium">Payout history</h2>
              {history.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  No payouts recorded yet.
                </p>
              ) : (
                <Table className="mt-3">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Affiliate</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead>Reference</TableHead>
                      <TableHead>Recorded</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map((payout) => (
                      <TableRow key={payout.id}>
                        <TableCell>
                          {payout.affiliate.name ||
                            payout.affiliate.referralCode}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={payout.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          {formatMinor(
                            payout.totalAmountMinor,
                            payout.currency,
                            digits,
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {payout.providerReference || "-"}
                        </TableCell>
                        <TableCell>
                          {formatDate(payout.processedAt || payout.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        ) : null}
      </div>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record a simulated payout</DialogTitle>
            <DialogDescription>
              This marks {selected.length} commission
              {selected.length === 1 ? "" : "s"} as paid for a total of{" "}
              {formatMinor(selectedTotal, currency, digits)}. No money is
              transferred.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirming(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button className="gap-2" onClick={submit} disabled={submitting}>
              {submitting ? <Spinner /> : null}
              {submitting ? "Recording..." : "Confirm simulated payout"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
