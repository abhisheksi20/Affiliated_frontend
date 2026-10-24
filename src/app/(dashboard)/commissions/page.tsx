"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/dashboard/state-panel";
import { useMoneyConfig } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiRequestError } from "@/lib/api/client";
import type { CommissionRecord, CommissionStatus } from "@/lib/api/types";
import { canReviewCommissions, getSession } from "@/lib/auth/session";
import { formatDate, formatMinor } from "@/lib/formatters";

const rejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Enter a reason of at least 3 characters")
    .max(500),
});

type RejectValues = z.infer<typeof rejectSchema>;

const statuses: Array<CommissionStatus | ""> = [
  "",
  "PENDING",
  "APPROVED",
  "PAID",
  "REJECTED",
];

export default function CommissionsPage() {
  return (
    <Suspense fallback={<TableSkeleton columns={6} />}>
      <CommissionsScreen />
    </Suspense>
  );
}

function CommissionsScreen() {
  const config = useMoneyConfig();
  const params = useSearchParams();
  const router = useRouter();
  const status = params.get("status") || "";
  const [rows, setRows] = useState<CommissionRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [rejecting, setRejecting] = useState<CommissionRecord | null>(null);
  const [busyId, setBusyId] = useState("");
  const [canReview, setCanReview] = useState(false);
  const form = useForm<RejectValues>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: "" },
  });

  useEffect(() => {
    setCanReview(canReviewCommissions(getSession()?.user.role || "AFFILIATE"));
  }, []);

  function load() {
    setLoading(true);
    setError("");
    const query = new URLSearchParams({ limit: "50" });
    if (status) query.set("status", status);
    api<CommissionRecord[]>(`/api/v1/commissions?${query.toString()}`)
      .then((response) => setRows(response.data))
      .catch((reason) =>
        setError(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not load commissions.",
        ),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function approve(id: string) {
    setBusyId(id);
    try {
      await api(`/api/v1/commissions/${id}/approve`, {
        method: "POST",
        body: {},
      });
      toast.success("Commission approved");
      load();
    } catch (reason) {
      toast.error(
        reason instanceof ApiRequestError
          ? reason.message
          : "Could not approve this commission.",
      );
    } finally {
      setBusyId("");
    }
  }

  async function reject(values: RejectValues) {
    if (!rejecting) return;
    try {
      await api(`/api/v1/commissions/${rejecting.id}/reject`, {
        method: "POST",
        body: values,
      });
      toast.success("Commission rejected");
      setRejecting(null);
      form.reset();
      load();
    } catch (reason) {
      toast.error(
        reason instanceof ApiRequestError
          ? reason.message
          : "Could not reject this commission.",
      );
    }
  }

  const digits = config?.minorUnitDigits ?? 2;

  return (
    <section>
      <h1 className="text-2xl font-semibold">Commissions</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Release a pending commission, or reject it with a reason. Amounts are
        calculated by the server.
      </p>
      <label className="mt-6 flex max-w-xs flex-col gap-2 text-sm">
        Status
        <select
          className="h-8 rounded-lg border bg-background px-2"
          value={status}
          onChange={(event) => {
            const next = new URLSearchParams(params.toString());
            if (event.target.value) next.set("status", event.target.value);
            else next.delete("status");
            router.replace(`/commissions?${next.toString()}`);
          }}
        >
          {statuses.map((value) => (
            <option key={value || "all"} value={value}>
              {value
                ? value[0] + value.slice(1).toLowerCase().replaceAll("_", " ")
                : "All"}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-6">
        {loading ? <TableSkeleton columns={canReview ? 6 : 5} /> : null}
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!loading && !error && rows.length === 0 ? (
          <EmptyState
            title="No commissions in this view"
            body="Change the status filter or record a new conversion."
          />
        ) : null}
        {!loading && !error && rows.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Affiliate</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Commission</TableHead>
                <TableHead>Created</TableHead>
                {canReview ? <TableHead>Action</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    {row.affiliate.name || row.affiliate.referralCode}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {row.externalOrderId || "-"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={row.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {formatMinor(row.amountMinor, row.currency, digits)}
                  </TableCell>
                  <TableCell>{formatDate(row.createdAt)}</TableCell>
                  {canReview ? (
                    <TableCell>
                      {row.status === "PENDING" ? (
                        <div className="flex gap-2">
                          <Button
                            className="gap-2"
                            size="sm"
                            disabled={busyId === row.id}
                            onClick={() => approve(row.id)}
                          >
                            {busyId === row.id ? <Spinner /> : null}
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              form.reset();
                              setRejecting(row);
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : row.rejectionReason ? (
                        <span className="text-xs text-muted-foreground">
                          {row.rejectionReason}
                        </span>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </div>
      <Dialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => {
          if (!open) setRejecting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject commission</DialogTitle>
            <DialogDescription>
              This decision is recorded and the commission cannot be paid.
            </DialogDescription>
          </DialogHeader>
          <form className="space-y-3" onSubmit={form.handleSubmit(reject)}>
            <div className="space-y-2">
              <Label htmlFor="reason">Reason</Label>
              <Textarea
                id="reason"
                maxLength={500}
                {...form.register("reason")}
                aria-invalid={Boolean(form.formState.errors.reason)}
              />
              {form.formState.errors.reason ? (
                <p className="text-sm text-destructive">
                  {form.formState.errors.reason.message}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejecting(null)}
              >
                Cancel
              </Button>
              <Button
                className="gap-2"
                type="submit"
                variant="destructive"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? <Spinner /> : null}
                Reject commission
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
