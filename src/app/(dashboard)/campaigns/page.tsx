"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/dashboard/status-badge";
import {
  EmptyState,
  ErrorState,
  ShellSkeleton,
  TableSkeleton,
} from "@/components/dashboard/state-panel";
import { useMoneyConfig } from "@/components/dashboard/shell";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiRequestError } from "@/lib/api/client";
import { canManageUsers, getSession } from "@/lib/auth/session";
import { formatDate, formatMinor } from "@/lib/formatters";
import { cn } from "cn";

const ACTION_COPY = {
  pause: {
    title: "Pause this campaign?",
    description:
      "Affiliates cannot apply while it is paused. You can resume it later.",
    confirm: "Pause",
    success: "Campaign paused",
  },
  resume: {
    title: "Resume this campaign?",
    description:
      "Affiliates can apply again while the campaign is inside its dates.",
    confirm: "Resume",
    success: "Campaign resumed",
  },
  end: {
    title: "End this campaign?",
    description:
      "New applications stop. The campaign can still be archived. It cannot be resumed.",
    confirm: "End campaign",
    success: "Campaign ended",
  },
  archive: {
    title: "Archive this campaign?",
    description:
      "The campaign stays as history and cannot be reopened. Affiliates will not see it as open.",
    confirm: "Archive",
    success: "Campaign archived",
  },
} as const;

type CampaignAction = keyof typeof ACTION_COPY;

type Campaign = {
  id: string;
  name: string;
  category: string;
  commissionType: "PERCENTAGE" | "FIXED";
  rateBps: number | null;
  amountMinor: number | null;
  currency: string;
  startsAt: string;
  endsAt: string | null;
  status: string;
};

export default function CampaignsPage() {
  const money = useMoneyConfig();
  const digits = money?.minorUnitDigits ?? 2;
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Campaign[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [pending, setPending] = useState<{
    id: string;
    name: string;
    action: CampaignAction;
  } | null>(null);
  const [note, setNote] = useState("");

  function load() {
    setLoading(true);
    setError("");
    api<Campaign[]>("/api/v1/campaigns?limit=100")
      .then(async (response) => {
        const pages = response.meta?.totalPages ?? 1;
        if (pages <= 1) {
          setRows(response.data);
          return;
        }
        const rest = await Promise.all(
          Array.from({ length: pages - 1 }, (_, index) =>
            api<Campaign[]>(`/api/v1/campaigns?limit=100&page=${index + 2}`),
          ),
        );
        setRows([...response.data, ...rest.flatMap((page) => page.data)]);
      })
      .catch((reason) =>
        setError(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not load campaigns.",
        ),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    const isAdmin = canManageUsers(getSession()?.user.role || "AFFILIATE");
    setAllowed(isAdmin);
    if (isAdmin) load();
    else setLoading(false);
  }, []);

  function ask(row: Campaign, action: CampaignAction) {
    setPending({ id: row.id, name: row.name, action });
    setNote("");
  }

  async function confirmAction() {
    if (!pending) return;
    const copy = ACTION_COPY[pending.action];
    setBusyId(pending.id);
    try {
      await api(`/api/v1/campaigns/${pending.id}/${pending.action}`, {
        method: "POST",
        body: { note: note.trim() || undefined },
      });
      toast.success(copy.success);
      setPending(null);
      setNote("");
      load();
    } catch (reason) {
      toast.error(
        reason instanceof ApiRequestError
          ? reason.message
          : "Could not update the campaign.",
      );
    } finally {
      setBusyId("");
    }
  }

  if (allowed === null) return <ShellSkeleton />;
  if (!allowed) {
    return (
      <section>
        <h1 className="text-2xl font-semibold">Campaigns</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Only an admin can manage campaigns.
        </p>
      </section>
    );
  }

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Campaigns</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Every campaign is listed here. Open one to edit it, or create a new draft.
          </p>
        </div>
        <Link
          href="/campaigns/new"
          className={cn(buttonVariants(), "shrink-0")}
        >
          Create campaign
        </Link>
      </div>
      <div className="mt-6">
        {loading ? <TableSkeleton columns={6} /> : null}
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!loading && !error && rows.length === 0 ? (
          <EmptyState
            title="No campaigns yet"
            body="Create a campaign to let affiliates apply."
          />
        ) : null}
        {!loading && !error && rows.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Commission</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.name}</TableCell>
                  <TableCell>{row.category || "-"}</TableCell>
                  <TableCell>{commissionText(row, digits)}</TableCell>
                  <TableCell>
                    {formatDate(row.startsAt)}
                    {row.endsAt ? ` – ${formatDate(row.endsAt)}` : ""}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={row.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/campaigns/${row.id}`}
                        className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                      >
                        Edit
                      </Link>
                      {row.status === "PUBLISHED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => ask(row, "pause")}
                        >
                          Pause
                        </Button>
                      ) : null}
                      {row.status === "PAUSED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => ask(row, "resume")}
                        >
                          Resume
                        </Button>
                      ) : null}
                      {row.status === "PUBLISHED" || row.status === "PAUSED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => ask(row, "end")}
                        >
                          End
                        </Button>
                      ) : null}
                      {row.status !== "ARCHIVED" && row.status !== "DRAFT" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => ask(row, "archive")}
                        >
                          Archive
                        </Button>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </div>
      <Dialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPending(null);
            setNote("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {pending ? ACTION_COPY[pending.action].title : "Confirm"}
            </DialogTitle>
            <DialogDescription>
              {pending
                ? `${pending.name}. ${ACTION_COPY[pending.action].description}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="campaign-status-note">Note (optional)</Label>
            <Textarea
              id="campaign-status-note"
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setPending(null);
                setNote("");
              }}
            >
              Cancel
            </Button>
            <Button disabled={!pending || busyId === pending.id} onClick={confirmAction}>
              {pending ? ACTION_COPY[pending.action].confirm : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function commissionText(row: Campaign, digits: number) {
  if (row.commissionType === "FIXED") {
    return formatMinor(row.amountMinor || 0, row.currency, digits);
  }
  return `${(row.rateBps || 0) / 100}%`;
}
