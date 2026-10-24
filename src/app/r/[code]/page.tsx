"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CheckoutSkeleton } from "@/components/dashboard/state-panel";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  commission: { amountMinor: number; currency: string; status: string };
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
    api<CheckoutOffer>(`/api/v1/demo/referral-codes/${encodeURIComponent(code)}`, { auth: false })
      .then((response) => {
        if (active) setOffer(response.data);
      })
      .catch((error) => {
        if (!active) return;
        setLoadError(error instanceof ApiRequestError ? error.message : "This referral link could not be opened.");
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
      setFormError(error instanceof ApiRequestError ? error.message : "The purchase could not be recorded.");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Checkout</CardTitle>
          <CardDescription>
            {offer ? `Referred by ${offer.displayName}` : "Complete a simulated purchase with this referral link."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadError ? <p className="text-sm text-destructive" role="alert">{loadError}</p> : null}
          {!offer && !loadError ? <CheckoutSkeleton /> : null}
          {offer && !order ? (
            <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
              <div className="rounded-lg border bg-background p-4">
                <p className="text-sm text-muted-foreground">Code {offer.referralCode}</p>
                {offer.campaign ? (
                  <p className="mt-1 text-sm">Campaign {offer.campaign.name}</p>
                ) : null}
                <p className="mt-1 text-lg font-semibold">{offer.product.name}</p>
                <p className="mt-1 text-2xl font-semibold">
                  {formatMinor(offer.product.priceMinor, offer.currency, offer.minorUnitDigits)}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerName">Name</Label>
                <Input id="customerName" autoComplete="name" maxLength={80} aria-invalid={Boolean(form.formState.errors.customerName)} {...form.register("customerName")} />
                {form.formState.errors.customerName ? <p className="text-sm text-destructive">{form.formState.errors.customerName.message}</p> : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="customerEmail">Email</Label>
                <Input id="customerEmail" type="email" autoComplete="email" maxLength={254} aria-invalid={Boolean(form.formState.errors.customerEmail)} {...form.register("customerEmail")} />
                {form.formState.errors.customerEmail ? <p className="text-sm text-destructive">{form.formState.errors.customerEmail.message}</p> : null}
              </div>
              {formError ? <p className="text-sm text-destructive" role="alert">{formError}</p> : null}
              <Button className="w-full gap-2" type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Spinner /> : null}
                {form.formState.isSubmitting ? "Recording purchase..." : "Complete purchase"}
              </Button>
              <p className="text-xs text-muted-foreground">This purchase is simulated. No payment is taken. The server sets the price and creates one pending commission.</p>
            </form>
          ) : null}
          {order ? (
            <div className="space-y-3">
              <p className="text-lg font-semibold">Purchase recorded</p>
              <p className="text-sm text-muted-foreground">Order {order.referral.externalOrderId}</p>
              <p>Amount {formatMinor(order.referral.orderAmountMinor, order.referral.currency)}</p>
              <p>
                Commission {formatMinor(order.commission.amountMinor, order.commission.currency)} is {statusLabel(order.commission.status).toLowerCase()}.
              </p>
              <p className="text-xs text-muted-foreground">No payment was taken. A manager can release this commission from the dashboard.</p>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </main>
  );
}
