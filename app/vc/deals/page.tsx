"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import VcNav from "@/app/components/vc-nav";
import DealsTable, { type DealTableRow } from "@/app/components/deals-table";
import AccessGate from "@/app/components/access-gate";

type Deal = DealTableRow & {
  status: string;
  created_at: string;
};

const VC_SETTINGS_KEY = "vc_settings_v1";
const DEFAULT_THESIS = "Backing early stage innovative startups with a strong usp";

function readFounderThesis() {
  if (typeof window === "undefined") return DEFAULT_THESIS;
  try {
    const raw = window.localStorage.getItem(VC_SETTINGS_KEY);
    if (!raw) return DEFAULT_THESIS;
    const parsed = JSON.parse(raw) as { founderThesis?: string };
    return (parsed.founderThesis || DEFAULT_THESIS).trim() || DEFAULT_THESIS;
  } catch {
    return DEFAULT_THESIS;
  }
}

function DealsPageInner() {
  const searchParams = useSearchParams();
  const sourceFilter = (searchParams.get("source") || "").trim();
  const [deals, setDeals] = useState<Deal[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualFiles, setManualFiles] = useState<File[]>([]);
  const [manualUploading, setManualUploading] = useState(false);
  const [manualStatus, setManualStatus] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/deals");
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error || "Failed to load deals.");
      setDeals(body.deals || []);
      setConfigured(body.configured !== false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load deals.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function submitManualUpload() {
    if (manualUploading) return;
    const name = manualName.trim();
    if (!name) {
      setManualStatus("Enter a deal name before uploading.");
      return;
    }
    if (manualFiles.length === 0) {
      setManualStatus("Select at least one PDF/image file.");
      return;
    }

    setManualUploading(true);
    setManualStatus("");
    try {
      const form = new FormData();
      form.append("dealName", name);
      form.append("source", "manual");
      form.append("thesis", readFounderThesis());
      for (const file of manualFiles) {
        form.append("files", file, file.name);
      }
      const res = await fetch("/api/deals/manual-upload", {
        method: "POST",
        body: form,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "Manual upload failed.");
      setManualStatus(
        `Uploaded ${manualFiles.length} file(s). First-pass=${body?.first_pass?.decision || "N/A"}, recommendation=${body?.recommendation || "n/a"}.`,
      );
      setManualName("");
      setManualFiles([]);
      await load();
    } catch (e) {
      setManualStatus(e instanceof Error ? e.message : "Manual upload failed.");
    } finally {
      setManualUploading(false);
    }
  }

  return (
    <AccessGate>
      <main className="min-h-screen bg-white text-black">
        <VcNav active="/deals" />
        <div className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Deal flow</h1>
          <div className="flex items-center gap-2">
            {sourceFilter ? (
              <Link href="/deals" className="border border-black px-3 py-1.5 text-xs uppercase tracking-[0.2em] hover:bg-black/5">
                Clear filter
              </Link>
            ) : null}
            <button onClick={load} className="border border-black px-3 py-1.5 text-xs uppercase tracking-[0.2em] hover:bg-black/5">
              Refresh
            </button>
          </div>
        </div>
        {sourceFilter ? <p className="mb-4 text-xs uppercase tracking-[0.15em] text-black/60">Filtered source: {sourceFilter}</p> : null}

        <section className="mb-6 border border-black p-4">
          <h2 className="text-xs font-bold uppercase tracking-[0.2em]">Manual upload</h2>
          <p className="mt-2 text-sm text-black/70">
            Upload one or more documents to create a deal with source <code>manual</code>. It will be ingested,
            indexed for RAG, first-pass screened, and fully screened when applicable.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <input
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
              placeholder="Deal name (e.g. Acme Robotics)"
              className="border border-black px-3 py-2 text-sm outline-none"
            />
            <input
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff,.bmp"
              onChange={(e) => setManualFiles(Array.from(e.target.files || []))}
              className="border border-black px-3 py-2 text-sm"
            />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={submitManualUpload}
              disabled={manualUploading}
              className="border border-black bg-black px-4 py-2 text-xs uppercase tracking-[0.2em] text-white disabled:opacity-40"
            >
              {manualUploading ? "Uploading..." : "Upload and screen"}
            </button>
            <span className="text-xs text-black/60">{manualFiles.length} file(s) selected</span>
          </div>
          {manualStatus ? <p className="mt-3 border border-black/20 p-2 text-sm">{manualStatus}</p> : null}
        </section>

        {!configured && (
          <p className="mb-6 border border-black bg-black/5 p-4 text-sm">
            Supabase is not configured yet. Add SUPABASE_URL and SUPABASE_SECRET_KEY to your
            env, run the schema in <code>supabase/schema.sql</code>, then seed with <code>npm run seed</code>.
            See <code>docs/supabase-setup.md</code>.
          </p>
        )}

        {error && <p className="mb-6 border border-black p-4 text-sm">{error}</p>}
        {loading ? (
          <p className="text-sm">Loading…</p>
        ) : deals.length === 0 ? (
          <p className="text-sm text-black/60">No deals yet. Send one to the inbound email or run the seed script.</p>
        ) : (
          <DealsTable
            deals={deals}
            sourceExact={sourceFilter || undefined}
            sourcePrefix={undefined}
            emptyMessage={sourceFilter ? "No deals found for this form source." : "No deals yet."}
          />
        )}
        </div>
      </main>
    </AccessGate>
  );
}

export default function DealsPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-white text-black" />}>
      <DealsPageInner />
    </Suspense>
  );
}
