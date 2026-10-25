"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  EmptyState,
  ErrorState,
  ShellSkeleton,
  TableSkeleton,
} from "@/components/dashboard/state-panel";
import { useMoneyConfig } from "@/components/dashboard/shell";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import type { PageMeta } from "@/lib/api/types";
import { canManageUsers, getSession } from "@/lib/auth/session";
import { formatDate, formatMinor } from "@/lib/formatters";

type CampaignOption = { id: string; name: string };

type Application = {
  id: string;
  status: string;
  affiliateMessage: string;
  requestedAt: string;
  reviewedAt: string | null;
  decisionReason: string;
  internalReviewNote: string;
  reviewedBy: { name: string; email: string } | null;
  affiliate: {
    name: string;
    email: string | null;
    referralCode?: string;
    payoutLabel?: string;
    createdAt?: string;
  };
  campaign: {
    id: string;
    name?: string;
    commissionType?: "PERCENTAGE" | "FIXED";
    rateBps?: number | null;
    amountMinor?: number | null;
    currency?: string;
    summary?: string;
    description?: string;
    terms?: string;
    eligibility?: string;
    eligibilityRules?: { summary: string }[];
    startsAt?: string;
    endsAt?: string | null;
    status?: string;
  };
};

const rejectSchema = z.object({
  reason: z.string().trim().min(3, "Enter at least 3 characters").max(500),
});
const approveSchema = z.object({
  internalReviewNote: z.string().trim().max(500).optional(),
});

export default function CampaignApplicationsPage() {
  const money = useMoneyConfig();
  const digits = money?.minorUnitDigits ?? 2;
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Application[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignOption[]>([]);
  const [meta, setMeta] = useState<PageMeta | null>(null);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("PENDING");
  const [campaignId, setCampaignId] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Application | null>(null);
  const [detailError, setDetailError] = useState("");
  const [mode, setMode] = useState<"view" | "approve" | "reject">("view");
  const [busy, setBusy] = useState(false);
  const rejectForm = useForm<z.infer<typeof rejectSchema>>({
    resolver: zodResolver(rejectSchema),
    defaultValues: { reason: "" },
  });
  const approveForm = useForm<z.infer<typeof approveSchema>>({
    resolver: zodResolver(approveSchema),
    defaultValues: { internalReviewNote: "" },
  });

  function load(nextPage = page, nextQuery = query) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      page: String(nextPage),
      limit: "20",
    });
    if (status) params.set("status", status);
    if (campaignId) params.set("campaignId", campaignId);
    if (nextQuery) params.set("search", nextQuery);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    api<Application[]>(`/api/v1/campaign-applications?${params.toString()}`)
      .then((response) => {
        setRows(response.data);
        setMeta(response.meta || null);
      })
      .catch((reason) =>
        setError(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not load applications.",
        ),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const isAdmin = canManageUsers(getSession()?.user.role || "AFFILIATE");
    setAllowed(isAdmin);
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    api<CampaignOption[]>("/api/v1/campaigns?limit=100")
      .then((response) => setCampaigns(response.data))
      .catch(() => setCampaigns([]));
    load(1);
    // Initial pending queue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openApplication(id: string) {
    setDetailError("");
    setMode("view");
    setSelected(null);
    try {
      const response = await api<Application>(
        `/api/v1/campaign-applications/${id}`,
      );
      setSelected(response.data);
    } catch (reason) {
      setDetailError(
        reason instanceof ApiRequestError
          ? reason.message
          : "Could not open this application.",
      );
      setSelected({ id } as Application);
    }
  }

  async function approve(values: z.infer<typeof approveSchema>) {
    if (!selected) return;
    setBusy(true);
    try {
      const response = await api<Application>(
        `/api/v1/campaign-applications/${selected.id}/approve`,
        {
          method: "POST",
          body: {
            internalReviewNote: values.internalReviewNote || undefined,
          },
        },
      );
      toast.success("Application approved");
      setSelected(response.data);
      setMode("view");
      load();
    } catch (reason) {
      toast.error(
        reason instanceof ApiRequestError
          ? reason.message
          : "Could not approve the application.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function reject(values: z.infer<typeof rejectSchema>) {
    if (!selected) return;
    setBusy(true);
    try {
      const response = await api<Application>(
        `/api/v1/campaign-applications/${selected.id}/reject`,
        { method: "POST", body: { reason: values.reason } },
      );
      toast.success("Application rejected");
      setSelected(response.data);
      setMode("view");
      rejectForm.reset();
      load();
    } catch (reason) {
      toast.error(
        reason instanceof ApiRequestError
          ? reason.message
          : "Could not reject the application.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (allowed === null) return <ShellSkeleton />;
  if (!allowed) {
    return (
      <section>
        <h1 className="text-2xl font-semibold">Campaign applications</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Only an admin can review applications.
        </p>
      </section>
    );
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold">Campaign applications</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Review requests from affiliates. Approval is separate from commission
        approval.
      </p>
      <form
        className="mt-6 grid gap-3 md:grid-cols-5"
        onSubmit={(event) => {
          event.preventDefault();
          setPage(1);
          setQuery(search);
          load(1, search);
        }}
      >
        <Input
          value={search}
          maxLength={80}
          placeholder="Search name, email, or campaign"
          aria-label="Search applications"
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          className="h-8 rounded-lg border bg-background px-2 text-sm"
          aria-label="Status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
        >
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <select
          className="h-8 rounded-lg border bg-background px-2 text-sm"
          aria-label="Campaign"
          value={campaignId}
          onChange={(event) => setCampaignId(event.target.value)}
        >
          <option value="">All campaigns</option>
          {campaigns.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <Input
          type="date"
          aria-label="From date"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
        />
        <div className="flex gap-2">
          <Input
            type="date"
            aria-label="To date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
          />
          <Button type="submit" variant="outline">
            Apply
          </Button>
        </div>
      </form>
      <div className="mt-6">
        {loading ? <TableSkeleton columns={8} /> : null}
        {error ? <ErrorState message={error} onRetry={() => load()} /> : null}
        {!loading && !error && rows.length === 0 ? (
          <EmptyState
            title="No applications in this view"
            body="Change the filters or wait for an affiliate to apply."
          />
        ) : null}
        {!loading && !error && rows.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Application</TableHead>
                <TableHead>Affiliate</TableHead>
                <TableHead>Campaign</TableHead>
                <TableHead>Commission</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Reviewer</TableHead>
                <TableHead>Reviewed</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.id}</TableCell>
                  <TableCell>
                    <div>{row.affiliate.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {row.affiliate.email || "-"}
                    </div>
                  </TableCell>
                  <TableCell>{row.campaign.name || "-"}</TableCell>
                  <TableCell>{commissionText(row, digits)}</TableCell>
                  <TableCell>{formatDate(row.requestedAt)}</TableCell>
                  <TableCell>
                    <StatusBadge status={row.status} />
                  </TableCell>
                  <TableCell>{row.reviewedBy?.name || "-"}</TableCell>
                  <TableCell>{formatDate(row.reviewedAt)}</TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openApplication(row.id)}
                    >
                      {row.status === "PENDING" ? "Review" : "View"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
        {meta && meta.totalPages > 1 ? (
          <div className="mt-4 flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={page <= 1}
              onClick={() => {
                const next = page - 1;
                setPage(next);
                load(next);
              }}
            >
              Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {meta.page} of {meta.totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={page >= meta.totalPages}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                load(next);
              }}
            >
              Next
            </Button>
          </div>
        ) : null}
      </div>
      <Dialog
        open={Boolean(selected) || Boolean(detailError)}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null);
            setDetailError("");
            setMode("view");
          }
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Application</DialogTitle>
            <DialogDescription>
              {selected?.id || "Application details"}
            </DialogDescription>
          </DialogHeader>
          {detailError ? (
            <p className="text-sm text-destructive">{detailError}</p>
          ) : null}
          {selected?.affiliate ? (
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-muted-foreground">Affiliate: </span>
                {selected.affiliate.name} ({selected.affiliate.email || "-"})
              </p>
              <p>
                <span className="text-muted-foreground">Payout label: </span>
                {selected.affiliate.payoutLabel || "-"}
              </p>
              <p>
                <span className="text-muted-foreground">Joined: </span>
                {formatDate(selected.affiliate.createdAt)}
              </p>
              <p>
                <span className="text-muted-foreground">Campaign: </span>
                {selected.campaign.name} · {commissionText(selected, digits)}
              </p>
              <p>
                <span className="text-muted-foreground">Eligibility: </span>
                {selected.campaign.eligibilityRules?.length
                  ? selected.campaign.eligibilityRules
                      .map((rule) => rule.summary)
                      .join(" ")
                  : selected.campaign.eligibility || "No extra requirements."}
              </p>
              <p>
                <span className="text-muted-foreground">Message: </span>
                {selected.affiliateMessage || "-"}
              </p>
              <p>
                <span className="text-muted-foreground">Submitted: </span>
                {formatDate(selected.requestedAt)}
              </p>
              <p className="flex items-center gap-2">
                <span className="text-muted-foreground">Status: </span>
                <StatusBadge status={selected.status} />
              </p>
              {selected.reviewedBy ? (
                <p>
                  <span className="text-muted-foreground">Reviewed by: </span>
                  {selected.reviewedBy.name} on {formatDate(selected.reviewedAt)}
                </p>
              ) : null}
              {selected.decisionReason ? (
                <p>
                  <span className="text-muted-foreground">Reason: </span>
                  {selected.decisionReason}
                </p>
              ) : null}
              {selected.internalReviewNote ? (
                <p>
                  <span className="text-muted-foreground">Internal note: </span>
                  {selected.internalReviewNote}
                </p>
              ) : null}
            </div>
          ) : null}
          {selected?.status === "PENDING" && mode === "view" ? (
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  rejectForm.reset();
                  setMode("reject");
                }}
              >
                Reject
              </Button>
              <Button
                type="button"
                onClick={() => {
                  approveForm.reset();
                  setMode("approve");
                }}
              >
                Approve
              </Button>
            </DialogFooter>
          ) : null}
          {mode === "approve" ? (
            <form className="space-y-3" onSubmit={approveForm.handleSubmit(approve)}>
              <div className="space-y-2">
                <Label htmlFor="internalReviewNote">Internal note (optional)</Label>
                <Textarea
                  id="internalReviewNote"
                  maxLength={500}
                  {...approveForm.register("internalReviewNote")}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setMode("view")}>
                  Back
                </Button>
                <Button className="gap-2" type="submit" disabled={busy}>
                  {busy ? <Spinner /> : null}
                  Confirm approval
                </Button>
              </DialogFooter>
            </form>
          ) : null}
          {mode === "reject" ? (
            <form className="space-y-3" onSubmit={rejectForm.handleSubmit(reject)}>
              <div className="space-y-2">
                <Label htmlFor="reason">Rejection reason</Label>
                <Textarea
                  id="reason"
                  maxLength={500}
                  {...rejectForm.register("reason")}
                />
                {rejectForm.formState.errors.reason ? (
                  <p className="text-sm text-destructive">
                    {rejectForm.formState.errors.reason.message}
                  </p>
                ) : null}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setMode("view")}>
                  Back
                </Button>
                <Button
                  className="gap-2"
                  type="submit"
                  variant="destructive"
                  disabled={busy}
                >
                  {busy ? <Spinner /> : null}
                  Reject application
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function commissionText(row: Application, digits: number) {
  if (row.campaign.commissionType === "FIXED") {
    return formatMinor(
      row.campaign.amountMinor || 0,
      row.campaign.currency || "INR",
      digits,
    );
  }
  if (row.campaign.rateBps == null) return "-";
  return `${row.campaign.rateBps / 100}%`;
}
