import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

export function MetricGridSkeleton() {
  return (
    <div
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      aria-busy="true"
      aria-live="polite"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="rounded-xl border bg-card p-6">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-4 h-8 w-32" />
          <Skeleton className="mt-3 h-3 w-40" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({
  columns = 4,
  rows = 6,
}: {
  columns?: number;
  rows?: number;
}) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <div className="flex gap-3 px-1">
        {Array.from({ length: columns }, (_, index) => (
          <Skeleton key={index} className="h-4 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, row) => (
        <div
          key={row}
          className="flex gap-3 rounded-lg border bg-card px-3 py-3"
        >
          {Array.from({ length: columns }, (_, column) => (
            <Skeleton key={column} className="h-5 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="mt-6 space-y-4" aria-busy="true" aria-live="polite">
      <Skeleton className="h-8 w-56" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full sm:col-span-2" />
      </div>
      <Skeleton className="mt-4 h-6 w-40" />
      <TableSkeleton columns={4} rows={4} />
    </div>
  );
}

export function PayoutSkeleton() {
  return (
    <div className="mt-6 space-y-8" aria-busy="true" aria-live="polite">
      <Skeleton className="h-9 w-full max-w-md" />
      <TableSkeleton columns={3} rows={4} />
      <Skeleton className="h-6 w-36" />
      <TableSkeleton columns={4} rows={3} />
    </div>
  );
}

export function CheckoutSkeleton() {
  return (
    <div
      className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="order-2 space-y-4 rounded-xl border bg-card p-6 lg:order-1">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
      <div className="order-1 space-y-4 rounded-xl border bg-card p-6 lg:order-2">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-6 w-28" />
      </div>
    </div>
  );
}

export function ShellSkeleton() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-muted/30"
      aria-busy="true"
      aria-live="polite"
    >
      <Spinner className="size-6 text-muted-foreground" />
    </div>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-dashed px-6 py-10 text-center">
      <p className="font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-8 text-center"
      role="alert"
    >
      <p className="font-medium">Something went wrong</p>
      <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      {onRetry ? (
        <Button className="mt-4" variant="outline" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}
