"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useMoneyConfig } from "@/components/dashboard/shell";
import { DetailSkeleton, ErrorState } from "@/components/dashboard/state-panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiRequestError } from "@/lib/api/client";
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
  statusNote: string;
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

export function CampaignForm({ campaignId }: { campaignId?: string }) {
  const router = useRouter();
  const money = useMoneyConfig();
  const digits = money?.minorUnitDigits ?? 2;
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [rules, setRules] = useState<RuleDefinition[]>([]);
  const [ruleAmounts, setRuleAmounts] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishNote, setPublishNote] = useState("");
  const [publishing, setPublishing] = useState(false);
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
  const commissionType = form.watch("commissionType");
  const editable = new Set(campaign?.editableFields ?? []);
  const archived = campaign?.status === "ARCHIVED";
  const commercialLocked = Boolean(campaign && !editable.has("eligibilityRules"));
  const canSave = !archived;

  function applyCampaign(next: Campaign) {
    setCampaign(next);
    form.reset({
      name: next.name,
      summary: next.summary || "",
      description: next.description || "",
      category: next.category || "",
      commissionType: next.commissionType,
      ratePercent: next.rateBps ? String(next.rateBps / 100) : "",
      amountMajor: next.amountMinor ? String(next.amountMinor / 10 ** digits) : "",
      startsAt: localInput(new Date(next.startsAt)),
      endsAt: next.endsAt ? localInput(new Date(next.endsAt)) : "",
      terms: next.terms || "",
    });
    const amounts: Record<string, string> = {};
    for (const rule of next.eligibilityRules || []) {
      amounts[rule.type] = String(rule.valueMinor / 10 ** digits);
    }
    setRuleAmounts(amounts);
  }

  function load() {
    setLoading(true);
    setError("");
    const requests: [
      Promise<{ data: Campaign } | null>,
      Promise<{ data: { rules: RuleDefinition[] } }>,
    ] = [
      campaignId
        ? api<Campaign>(`/api/v1/campaigns/${campaignId}`)
        : Promise.resolve(null),
      api<{ rules: RuleDefinition[] }>("/api/v1/campaigns/form-metadata"),
    ];
    Promise.all(requests)
      .then(([campaignResponse, metadata]) => {
        setRules(metadata.data.rules);
        if (campaignResponse) {
          applyCampaign(campaignResponse.data);
        }
      })
      .catch((reason) =>
        setError(
          reason instanceof ApiRequestError
            ? reason.message
            : "Could not open the campaign form.",
        ),
      )
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // The form is loaded for one campaign id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId]);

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
    const allowed = campaign
      ? campaign.editableFields?.length
        ? campaign.editableFields
        : ["name", "summary", "description", "category"]
      : null;
    const payload = allowed
      ? Object.fromEntries(Object.entries(body).filter(([key]) => allowed.includes(key)))
      : body;
    try {
      if (campaign) {
        const saved = await api<Campaign>(`/api/v1/campaigns/${campaign.id}`, {
          method: "PATCH",
          body: payload,
        });
        applyCampaign(saved.data);
        toast.success("Campaign saved");
      } else {
        await api("/api/v1/campaigns", { method: "POST", body: payload });
        toast.success("Draft saved");
        router.push("/campaigns");
      }
    } catch (reason) {
      toast.error(
        reason instanceof ApiRequestError
          ? reason.message
          : "Could not save the campaign.",
      );
    }
  }

  async function publish() {
    if (!campaign) return;
    setPublishing(true);
    try {
      const saved = await api<Campaign>(`/api/v1/campaigns/${campaign.id}/publish`, {
        method: "POST",
        body: { note: publishNote.trim() || undefined },
      });
      applyCampaign(saved.data);
      setPublishOpen(false);
      setPublishNote("");
      toast.success("Campaign published");
    } catch (reason) {
      toast.error(
        reason instanceof ApiRequestError
          ? reason.message
          : "Could not publish the campaign.",
      );
    } finally {
      setPublishing(false);
    }
  }

  return (
    <section>
      <Link
        href="/campaigns"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        Back to campaigns
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">
        {campaignId ? "Edit campaign" : "Create campaign"}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {campaign?.status && campaign.status !== "DRAFT"
          ? "Commission, dates, terms, and eligibility stay locked after publication."
          : "Save a draft, then preview and publish it from this page."}
        {campaign?.statusNote ? ` Last note: ${campaign.statusNote}` : ""}
      </p>
      {loading ? <div className="mt-6"><DetailSkeleton /></div> : null}
      {error ? (
        <div className="mt-6">
          <ErrorState message={error} onRetry={load} />
        </div>
      ) : null}
      {!loading && !error ? (
        <form
          className="mt-6 grid max-w-3xl gap-4"
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
        >
          <Field label="Name" error={form.formState.errors.name?.message}>
            <Input maxLength={80} disabled={archived} {...form.register("name")} />
          </Field>
          <Field label="Summary" error={form.formState.errors.summary?.message}>
            <Input maxLength={160} disabled={archived} {...form.register("summary")} />
          </Field>
          <Field label="Description" error={form.formState.errors.description?.message}>
            <Textarea maxLength={2000} disabled={archived} {...form.register("description")} />
          </Field>
          <Field label="Category" error={form.formState.errors.category?.message}>
            <Input maxLength={40} disabled={archived} {...form.register("category")} />
          </Field>
          <fieldset disabled={commercialLocked} className="grid gap-4 disabled:opacity-60">
            {commercialLocked ? (
              <p className="text-sm text-muted-foreground">
                Commission, dates, terms, and eligibility are locked.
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
          <div className="flex flex-wrap gap-2">
            {canSave ? (
              <Button className="gap-2" type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Spinner /> : null}
                {campaign ? "Save changes" : "Save draft"}
              </Button>
            ) : null}
            {campaign?.status === "DRAFT" ? (
              <>
                <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
                  Preview
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setPublishNote("");
                    setPublishOpen(true);
                  }}
                >
                  Publish
                </Button>
              </>
            ) : null}
          </div>
        </form>
      ) : null}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Preview</DialogTitle>
            <DialogDescription>
              This is the saved campaign. It is not published.
            </DialogDescription>
          </DialogHeader>
          {campaign ? <CampaignPreview campaign={campaign} digits={digits} /> : null}
        </DialogContent>
      </Dialog>
      <Dialog
        open={publishOpen}
        onOpenChange={(open) => {
          setPublishOpen(open);
          if (!open) setPublishNote("");
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Publish this campaign?</DialogTitle>
            <DialogDescription>
              Affiliates can apply after it is published and the start date has
              passed. Commission, dates, terms, and eligibility stay locked.
            </DialogDescription>
          </DialogHeader>
          {campaign ? <CampaignPreview campaign={campaign} digits={digits} /> : null}
          <div className="space-y-2">
            <Label htmlFor="publish-note">Note (optional)</Label>
            <Textarea
              id="publish-note"
              maxLength={500}
              value={publishNote}
              onChange={(event) => setPublishNote(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPublishOpen(false)}>
              Cancel
            </Button>
            <Button disabled={publishing} onClick={publish}>
              {publishing ? <Spinner /> : null}
              Publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function CampaignPreview({ campaign, digits }: { campaign: Campaign; digits: number }) {
  const commission =
    campaign.commissionType === "FIXED"
      ? formatMinor(campaign.amountMinor || 0, campaign.currency, digits)
      : `${(campaign.rateBps || 0) / 100}%`;
  return (
    <div className="space-y-2 text-sm">
      <p className="font-medium">{campaign.name}</p>
      <p>{campaign.summary || campaign.description || "No description."}</p>
      <p>{commission}</p>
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

function localInput(date: Date) {
  const copy = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return copy.toISOString().slice(0, 16);
}
