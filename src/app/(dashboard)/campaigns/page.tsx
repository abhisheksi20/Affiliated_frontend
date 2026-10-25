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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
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

const schema = z
  .object({
    name: z.string().trim().min(2, "Enter a name").max(80),
    summary: z.string().trim().max(160).optional(),
    description: z.string().trim().max(2000).optional(),
    category: z.string().trim().max(40).optional(),
    commissionType: z.enum(["PERCENTAGE", "FIXED"]),
    ratePercent: z.string().optional(),
    amountMajor: z.string().optional(),
    startsAt: z.string().min(1, "Choose a start date"),
    endsAt: z.string().optional(),
    terms: z.string().trim().max(2000).optional(),
  })
  .superRefine((value, context) => {
    if (value.commissionType === "PERCENTAGE") {
      const rate = Number(value.ratePercent);
      if (!value.ratePercent || Number.isNaN(rate) || rate <= 0 || rate > 100) {
        context.addIssue({
          code: "custom",
          path: ["ratePercent"],
          message: "Enter a rate from 0.01 to 100",
        });
      }
    }
    if (value.commissionType === "FIXED") {
      const amount = Number(value.amountMajor);
      if (!value.amountMajor || Number.isNaN(amount) || amount <= 0) {
        context.addIssue({
          code: "custom",
          path: ["amountMajor"],
          message: "Enter a commission amount",
        });
      }
    }
    if (value.endsAt && new Date(value.endsAt) <= new Date(value.startsAt)) {
      context.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "End must be after the start",
      });
    }
  });

type FormValues = z.infer<typeof schema>;

type Campaign = {
  id: string;
  name: string;
  summary: string;
  description: string;
  category: string;
  commissionType: "PERCENTAGE" | "FIXED";
  rateBps: number | null;
  amountMinor: number | null;
  currency: string;
  startsAt: string;
  endsAt: string | null;
  status: string;
  terms: string;
  eligibilityRules: { type: string; valueMinor: number; summary: string }[];
  editableFields: string[];
  open: boolean;
};

type RuleDefinition = {
  type: string;
  label: string;
  description: string;
};

export default function CampaignsPage() {
  const money = useMoneyConfig();
  const digits = money?.minorUnitDigits ?? 2;
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rows, setRows] = useState<Campaign[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      summary: "",
      description: "",
      category: "",
      commissionType: "PERCENTAGE",
      ratePercent: "10",
      amountMajor: "",
      startsAt: localInput(new Date()),
      endsAt: "",
      terms: "",
    },
  });
  const [rules, setRules] = useState<RuleDefinition[]>([]);
  const [ruleAmounts, setRuleAmounts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [preview, setPreview] = useState<Campaign | null>(null);
  const [pendingPublish, setPendingPublish] = useState<Campaign | null>(null);
  const commissionType = form.watch("commissionType");
  const locked = editing
    ? !editing.editableFields.includes("eligibilityRules")
    : false;

  function load() {
    setLoading(true);
    setError("");
    api<Campaign[]>("/api/v1/campaigns?limit=100")
      .then((response) => setRows(response.data))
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
    if (isAdmin) {
      load();
      api<{ rules: RuleDefinition[] }>("/api/v1/campaigns/form-metadata")
        .then((response) => setRules(response.data.rules))
        .catch(() => setRules([]));
    } else setLoading(false);
  }, []);

  async function onSubmit(values: FormValues) {
    const body: Record<string, unknown> = {
      name: values.name,
      summary: values.summary || undefined,
      description: values.description || undefined,
      category: values.category || undefined,
      commissionType: values.commissionType,
      startsAt: new Date(values.startsAt).toISOString(),
      endsAt: values.endsAt ? new Date(values.endsAt).toISOString() : null,
      terms: values.terms || undefined,
      eligibilityRules: rules
        .filter((rule) => Number(ruleAmounts[rule.type]) > 0)
        .map((rule) => ({
          type: rule.type,
          operator: "GTE",
          valueMinor: Math.round(Number(ruleAmounts[rule.type]) * 10 ** digits),
        })),
    };
    if (values.commissionType === "PERCENTAGE") {
      body.rateBps = Math.round(Number(values.ratePercent) * 100);
    } else {
      body.amountMinor = Math.round(Number(values.amountMajor) * 10 ** digits);
    }
    const payload = editing
      ? Object.fromEntries(
          Object.entries(body).filter(([key]) => editing.editableFields.includes(key)),
        )
      : body;
    try {
      if (editing) {
        await api(`/api/v1/campaigns/${editing.id}`, { method: "PATCH", body: payload });
        toast.success("Campaign saved");
        setEditing(null);
      } else {
        await api("/api/v1/campaigns", { method: "POST", body: payload });
        toast.success("Draft saved");
      }
      form.reset({
        ...form.getValues(),
        name: "",
        summary: "",
        description: "",
        category: "",
        terms: "",
      });
      setRuleAmounts({});
      load();
    } catch (reason) {
      toast.error(
        reason instanceof ApiRequestError
          ? reason.message
          : "Could not save the campaign.",
      );
    }
  }

  function beginEdit(row: Campaign) {
    setEditing(row);
    form.reset({
      name: row.name,
      summary: row.summary || "",
      description: row.description || "",
      category: row.category || "",
      commissionType: row.commissionType,
      ratePercent: row.rateBps ? String(row.rateBps / 100) : "",
      amountMajor: row.amountMinor
        ? String(row.amountMinor / 10 ** digits)
        : "",
      startsAt: localInput(new Date(row.startsAt)),
      endsAt: row.endsAt ? localInput(new Date(row.endsAt)) : "",
      terms: row.terms || "",
    });
    const amounts: Record<string, string> = {};
    for (const rule of row.eligibilityRules || []) {
      amounts[rule.type] = String(rule.valueMinor / 10 ** digits);
    }
    setRuleAmounts(amounts);
  }

  async function transition(id: string, action: string, success: string) {
    setBusyId(id);
    try {
      await api(`/api/v1/campaigns/${id}/${action}`, { method: "POST", body: {} });
      toast.success(success);
      setPendingPublish(null);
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
      <h1 className="text-2xl font-semibold">Campaigns</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Save a draft, preview it, then publish. After publication, only the
        name, summary, description, and category can change.
      </p>
      <form
        className="mt-6 grid max-w-3xl gap-4"
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
      >
        <Field label="Name" error={form.formState.errors.name?.message}>
          <Input maxLength={80} {...form.register("name")} />
        </Field>
        <Field label="Summary" error={form.formState.errors.summary?.message}>
          <Input maxLength={160} {...form.register("summary")} />
        </Field>
        <Field label="Description" error={form.formState.errors.description?.message}>
          <Textarea maxLength={2000} {...form.register("description")} />
        </Field>
        <Field label="Category" error={form.formState.errors.category?.message}>
          <Input maxLength={40} {...form.register("category")} />
        </Field>
        <fieldset disabled={locked} className="grid gap-4 disabled:opacity-60">
          {locked ? (
            <p className="text-sm text-muted-foreground">
              Commission, dates, terms, and eligibility are locked after publication.
            </p>
          ) : null}
          <Field label="Commission type">
            <select
              className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              {...form.register("commissionType")}
            >
              <option value="PERCENTAGE">Percentage</option>
              <option value="FIXED">Fixed amount</option>
            </select>
          </Field>
          {commissionType === "PERCENTAGE" ? (
            <Field label="Rate (%)" error={form.formState.errors.ratePercent?.message}>
              <Input inputMode="decimal" {...form.register("ratePercent")} />
            </Field>
          ) : (
            <Field
              label={`Amount (${money?.currency || "INR"})`}
              error={form.formState.errors.amountMajor?.message}
            >
              <Input inputMode="decimal" {...form.register("amountMajor")} />
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Starts" error={form.formState.errors.startsAt?.message}>
              <Input type="datetime-local" {...form.register("startsAt")} />
            </Field>
            <Field label="Ends (optional)" error={form.formState.errors.endsAt?.message}>
              <Input type="datetime-local" {...form.register("endsAt")} />
            </Field>
          </div>
          {rules.map((rule) => (
            <Field key={rule.type} label={`${rule.label} (${money?.currency || "INR"})`}>
              <Input
                inputMode="decimal"
                value={ruleAmounts[rule.type] || ""}
                placeholder={rule.description}
                onChange={(event) =>
                  setRuleAmounts((current) => ({
                    ...current,
                    [rule.type]: event.target.value,
                  }))
                }
              />
            </Field>
          ))}
          <Field label="Terms" error={form.formState.errors.terms?.message}>
            <Textarea maxLength={2000} {...form.register("terms")} />
          </Field>
        </fieldset>
        <div className="flex gap-2">
          <Button
            className="w-fit gap-2"
            type="submit"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? <Spinner /> : null}
            {editing ? "Save changes" : "Save draft"}
          </Button>
          {editing ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditing(null);
                setRuleAmounts({});
                form.reset();
              }}
            >
              Cancel
            </Button>
          ) : null}
        </div>
      </form>
      <div className="mt-10">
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
                      <Button size="sm" variant="outline" onClick={() => beginEdit(row)}>
                        Edit
                      </Button>
                      {row.status === "DRAFT" ? (
                        <>
                          <Button size="sm" variant="outline" onClick={() => setPreview(row)}>
                            Preview
                          </Button>
                          <Button size="sm" onClick={() => setPendingPublish(row)}>
                            Publish
                          </Button>
                        </>
                      ) : null}
                      {row.status === "PUBLISHED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => transition(row.id, "pause", "Campaign paused")}
                        >
                          Pause
                        </Button>
                      ) : null}
                      {row.status === "PAUSED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => transition(row.id, "resume", "Campaign resumed")}
                        >
                          Resume
                        </Button>
                      ) : null}
                      {row.status === "PUBLISHED" || row.status === "PAUSED" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => transition(row.id, "end", "Campaign ended")}
                        >
                          End
                        </Button>
                      ) : null}
                      {row.status !== "ARCHIVED" && row.status !== "DRAFT" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === row.id}
                          onClick={() => transition(row.id, "archive", "Campaign archived")}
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
      <Dialog open={preview !== null} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Preview</DialogTitle>
            <DialogDescription>
              This is the affiliate view. It is not published.
            </DialogDescription>
          </DialogHeader>
          {preview ? <CampaignPreview campaign={preview} digits={digits} /> : null}
        </DialogContent>
      </Dialog>
      <Dialog
        open={pendingPublish !== null}
        onOpenChange={(open) => !open && setPendingPublish(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish this campaign?</DialogTitle>
            <DialogDescription>
              Affiliates can apply after it is published and the start date has
              passed. Commission, dates, terms, and eligibility stay locked.
            </DialogDescription>
          </DialogHeader>
          {pendingPublish ? (
            <CampaignPreview campaign={pendingPublish} digits={digits} />
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingPublish(null)}>
              Cancel
            </Button>
            <Button
              disabled={!pendingPublish || busyId === pendingPublish.id}
              onClick={() =>
                pendingPublish &&
                transition(pendingPublish.id, "publish", "Campaign published")
              }
            >
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function CampaignPreview({
  campaign,
  digits,
}: {
  campaign: Campaign;
  digits: number;
}) {
  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">{campaign.name}</p>
      <p>{campaign.summary || campaign.description || "No description."}</p>
      <p>{commissionText(campaign, digits)}</p>
      <p>
        {formatDate(campaign.startsAt)}
        {campaign.endsAt ? ` – ${formatDate(campaign.endsAt)}` : ""}
      </p>
      {(campaign.eligibilityRules || []).map((rule) => (
        <p key={rule.type}>{rule.summary}</p>
      ))}
      <p>{campaign.terms || "No extra terms."}</p>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}

function commissionText(row: Campaign, digits: number) {
  if (row.commissionType === "FIXED") {
    return formatMinor(row.amountMinor || 0, row.currency, digits);
  }
  return `${(row.rateBps || 0) / 100}%`;
}

function localInput(date: Date) {
  const copy = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return copy.toISOString().slice(0, 16);
}
