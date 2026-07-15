"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import VcNav from "@/app/components/vc-nav";
import DealsTable, { type DealTableRow } from "@/app/components/deals-table";
import AccessGate from "@/app/components/access-gate";

type InboxResponse = {
  configured: boolean;
  inbound_email: string;
  received_count: number;
  analyzed_count: number;
  deals: DealTableRow[];
};

const durations = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "90d", label: "Last 90 days" },
  { value: "custom", label: "Custom days" },
  { value: "all", label: "All time" },
];

export default function MailInboxPage() {
  const [duration, setDuration] = useState("30d");
  const [customDays, setCustomDays] = useState("45");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<InboxResponse>({
    configured: false,
    inbound_email: "deals@inbound.baseerah.dev",
    received_count: 0,
    analyzed_count: 0,
    deals: [],
  });

  const query = useMemo(() => {
    const params = new URLSearchParams();
    params.set("duration", duration);
    if (duration === "custom") params.set("days", customDays);
    return params.toString();
  }, [customDays, duration]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/mail-inbox?${query}`, { cache: "no-store" });
        const payload = (await response.json()) as InboxResponse;
        if (!response.ok) throw new Error((payload as { error?: string }).error || "Failed to load inbox.");
        if (!cancelled) setData(payload);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load inbox.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [query]);

  return (
    <AccessGate>
      <main className="min-h-screen text-black">
        <VcNav active="/mail-inbox" />
        <section className="mx-auto w-full max-w-6xl space-y-6 px-6 py-12">
        <header className="space-y-2">
          <p className="text-xs uppercase tracking-[0.2em] text-black/60">Cold outreach</p>
          <h1 className="text-3xl font-semibold tracking-tight">Mail Inbox</h1>
          <p className="text-sm text-black/70">
            Inbound email: <span className="font-medium text-black">{data.inbound_email}</span>
          </p>
        </header>

        <div className="grid gap-3 md:grid-cols-3">
          <article className="border border-black bg-white p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-black/60">Deals received</p>
            <p className="mt-2 text-3xl font-semibold">{data.received_count}</p>
          </article>
          <article className="border border-black bg-white p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-black/60">Deals analyzed</p>
            <p className="mt-2 text-3xl font-semibold">{data.analyzed_count}</p>
          </article>
          <article className="border border-black bg-white p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-black/60">Analysis rate</p>
            <p className="mt-2 text-3xl font-semibold">
              {data.received_count > 0 ? Math.round((data.analyzed_count / data.received_count) * 100) : 0}%
            </p>
          </article>
        </div>

        <div className="flex flex-wrap items-end gap-3 border border-black bg-white p-4">
          <label className="text-xs uppercase tracking-[0.15em]">
            Timeframe
            <select
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              className="mt-1 block border border-black px-2 py-1 text-sm normal-case tracking-normal"
            >
              {durations.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          {duration === "custom" ? (
            <label className="text-xs uppercase tracking-[0.15em]">
              Days
              <input
                type="number"
                min={1}
                value={customDays}
                onChange={(event) => setCustomDays(event.target.value)}
                className="mt-1 block w-28 border border-black px-2 py-1 text-sm normal-case tracking-normal"
              />
            </label>
          ) : null}
        </div>

        {error ? <p className="border border-black bg-white p-3 text-sm">{error}</p> : null}
        {loading ? <p className="text-sm text-black/70">Loading inbox…</p> : null}
        {!loading && !error ? (
          <DealsTable
            deals={data.deals}
            sourceExact="email_experimental"
            showSenderEmailColumn
            showCreatedAtColumn
            emptyMessage="No inbound email leads for the selected timeframe."
          />
        ) : null}


        </section>
      </main>
    </AccessGate>
  );
}
