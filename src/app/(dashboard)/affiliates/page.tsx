"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/dashboard/state-panel";
import { api, ApiRequestError } from "@/lib/api/client";
import type { AffiliateRecord } from "@/lib/api/types";
import { formatDate } from "@/lib/formatters";

export default function AffiliatesPage() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState<AffiliateRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  function load(nextQuery = query) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ limit: "50" });
    if (nextQuery) params.set("search", nextQuery);
    api<AffiliateRecord[]>(`/api/v1/affiliates?${params.toString()}`)
      .then((response) => setRows(response.data))
      .catch((reason) => setError(reason instanceof ApiRequestError ? reason.message : "Could not load affiliates."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load("");
    // Initial staff list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <h1 className="text-2xl font-semibold">Affiliates</h1>
      <p className="mt-1 text-sm text-muted-foreground">People who can refer customers, and the code attached to each of them.</p>
      <form
        className="mt-6 flex max-w-md gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setQuery(search);
          load(search);
        }}
      >
        <Input value={search} maxLength={80} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, email, or code" aria-label="Search affiliates" />
        <Button type="submit" variant="outline">Search</Button>
      </form>
      <div className="mt-6">
        {loading ? <TableSkeleton columns={4} /> : null}
        {error ? <ErrorState message={error} onRetry={() => load()} /> : null}
        {!loading && !error && rows.length === 0 ? (
          <EmptyState title="No affiliates found" body={query ? "Try a different search." : "Affiliates appear here after they register in the mobile app."} />
        ) : null}
        {!loading && !error && rows.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Code</TableHead>
                <TableHead>Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link className="font-medium underline-offset-4 hover:underline" href={`/affiliates/${row.id}`}>{row.name}</Link>
                  </TableCell>
                  <TableCell>{row.email || "-"}</TableCell>
                  <TableCell className="font-mono text-xs">{row.referralCode}</TableCell>
                  <TableCell>{formatDate(row.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </div>
    </section>
  );
}
