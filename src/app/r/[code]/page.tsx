"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CheckoutSkeleton } from "@/components/dashboard/state-panel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { api, ApiRequestError } from "@/lib/api/client";
import { formatMinor, statusLabel } from "@/lib/formatters";

const schema = z.object({
  customerName: z.string().trim().min(1, "Enter your name").max(80),
  customerEmail: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .max(254, "Enter a valid email address"),
});

type FormValues = z.infer<typeof schema>;

type CheckoutOffer = {
  referralCode: string;
  displayName: string;
  currency: string;
  minorUnitDigits: number;
  product: { name: string; priceMinor: number };
  campaign?: {
    name: string;
    commissionType: "PERCENTAGE" | "FIXED";
    rateBps: number | null;
    amountMinor: number | null;
  } | null;
};

type OrderResult = {
  simulated: boolean;
  referral: { externalOrderId: string; orderAmountMinor: number; currency: string };
  eligible?: boolean;
  commission: { amountMinor: number; currency: string; status: string } | null;
};

export default function CheckoutPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code || "").toUpperCase();
  const [offer, setOffer] = useState<CheckoutOffer | null>(null);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [order, setOrder] = useState<OrderResult | null>(null);
  const idempotencyKey = useRef<string | null>(null);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { customerName: "", customerEmail: "" },
  });

  useEffect(() => {
    let active = true;
    api<CheckoutOffer>(`/api/v1/demo/referral-codes/${encodeURIComponent(code)}`, {
      auth: false,
    })
      .then((response) => {
        if (active) setOffer(response.data);
      })
      .catch((error) => {
        if (!active) return;
        setLoadError(
          error instanceof ApiRequestError
            ? error.message
            : "This referral link could not be opened.",
        );
      });
    return () => {
      active = false;
    };
  }, [code]);

  async function onSubmit(values: FormValues) {
    setFormError("");
    if (!idempotencyKey.current) {
      idempotencyKey.current = crypto.randomUUID();
    }
    try {
      const response = await api<OrderResult>("/api/v1/demo/orders", {
        method: "POST",
        auth: false,
        body: {
          referralCode: code,
          customerName: values.customerName,
          customerEmail: values.customerEmail,
          idempotencyKey: idempotencyKey.current,
        },
      });
      setOrder(response.data);
    } catch (error) {
      setFormError(
        error instanceof ApiRequestError
          ? error.message
          : "The purchase could not be recorded.",
      );
    }
  }

  const price = offer
    ? formatMinor(offer.product.priceMinor, offer.currency, offer.minorUnitDigits)
    : "";

  return (
    <main className="min-h-screen bg-muted/40">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-muted-foreground">Checkout</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              {offer?.product.name || "Your order"}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {offer
                ? `Referred by ${offer.displayName}`
                : "Complete a simulated purchase with this referral link."}
              {offer?.campaign ? ` · ${offer.campaign.name}` : ""}
            </p>
          </div>
          <Badge variant="secondary">Simulated</Badge>
        </header>

        {loadError ? (
          <div
            className="rounded-xl border border-destructive/30 bg-card px-6 py-10 text-center"
            role="alert"
          >
            <p className="font-medium">This checkout could not be opened</p>
            <p className="mt-1 text-sm text-muted-foreground">{loadError}</p>
          </div>
        ) : null}

        {!offer && !loadError ? <CheckoutSkeleton /> : null}

        {offer && !order ? (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
            <form
              className="order-2 space-y-6 rounded-xl border bg-card p-5 sm:p-6 lg:order-1"
              onSubmit={form.handleSubmit(onSubmit)}
              noValidate
            >
              <div>
                <h2 className="text-lg font-semibold">Contact</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  This name and email are stored with the order.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerName">Full name</Label>
                <Input
                  id="customerName"
                  autoComplete="name"
                  maxLength={80}
                  placeholder="Your name"
                  aria-invalid={Boolean(form.formState.errors.customerName)}
                  {...form.register("customerName")}
                />
                {form.formState.errors.customerName ? (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.customerName.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerEmail">Email</Label>
                <Input
                  id="customerEmail"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(form.formState.errors.customerEmail)}
                  {...form.register("customerEmail")}
                />
                {form.formState.errors.customerEmail ? (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.customerEmail.message}
                  </p>
                ) : null}
              </div>
              {formError ? (
                <p className="text-sm text-destructive" role="alert">
                  {formError}
                </p>
              ) : null}
              <Button
                className="h-11 w-full gap-2 text-base"
                type="submit"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting ? <Spinner /> : null}
                {form.formState.isSubmitting ? "Placing order..." : `Place order · ${price}`}
              </Button>
              <p className="text-xs leading-5 text-muted-foreground">
                No payment is taken. The server sets the price and records one
                pending commission for the referrer.
              </p>
            </form>

            <aside className="order-1 rounded-xl border bg-card p-5 sm:p-6 lg:sticky lg:top-8 lg:order-2">
              <h2 className="text-lg font-semibold">Order summary</h2>
              <div className="mt-5 flex gap-4">
                <div
                  className="flex size-16 shrink-0 items-center justify-center rounded-lg bg-muted text-lg font-semibold"
                  aria-hidden="true"
                >
                  {offer.product.name.slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{offer.product.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">Qty 1</p>
                  {offer.campaign ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      Campaign {offer.campaign.name}
                    </p>
                  ) : null}
                </div>
                <p className="font-medium">{price}</p>
              </div>
              <Separator className="my-5" />
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd>{price}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Payment</dt>
                  <dd>Not collected</dd>
                </div>
              </dl>
              <Separator className="my-5" />
              <div className="flex items-baseline justify-between gap-4">
                <p className="font-medium">Total</p>
                <p className="text-2xl font-semibold tracking-tight">{price}</p>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Referral code {offer.referralCode}
              </p>
            </aside>
          </div>
        ) : null}

        {offer && order ? (
          <div className="mx-auto max-w-lg rounded-xl border bg-card p-6 sm:p-8">
            <div className="flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <CheckIcon />
            </div>
            <h2 className="mt-5 text-2xl font-semibold tracking-tight">
              Order confirmed
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {offer.product.name} for {form.getValues("customerName") || "you"} is
              recorded. No payment was taken.
            </p>
            <dl className="mt-6 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Order</dt>
                <dd className="font-mono text-xs">
                  {order.referral.externalOrderId}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Total</dt>
                <dd>
                  {formatMinor(
                    order.referral.orderAmountMinor,
                    order.referral.currency,
                    offer.minorUnitDigits,
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Referrer commission</dt>
                <dd>
                  {order.commission
                    ? `${formatMinor(
                        order.commission.amountMinor,
                        order.commission.currency,
                        offer.minorUnitDigits,
                      )} · ${statusLabel(order.commission.status).toLowerCase()}`
                    : "Not eligible"}
                </dd>
              </div>
            </dl>
            <p className="mt-6 text-xs leading-5 text-muted-foreground">
              {order.commission
                ? "A manager can release this commission from the dashboard."
                : "This order was recorded, but it did not meet the campaign eligibility rules, so no commission was created."}
            </p>
          </div>
        ) : null}
      </div>
    </main>
  );
}
