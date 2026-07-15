"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import VcNav from "@/app/components/vc-nav";
import AccessGate from "@/app/components/access-gate";

type Screening = {
  id: string;
  kind: string;
  decision?: string | null;
  recommendation?: string | null;
  weighted_total_score?: number | null;
  reason?: string | null;
  thesis?: string | null;
  verdict?: Record<string, unknown> | null;
  created_at: string;
};

type DealDetail = {
  deal: {
    id: string;
    name: string;
    source: string;
    sender_email?: string | null;
    subject?: string | null;
    stage?: string | null;
    status: string;
    created_at: string;
  };
  documents: { id: string; file_name: string; blob_url?: string | null }[];
  screenings: Screening[];
};

type VcSettings = {
  founderThesis: string;
  dueDiligenceTemplate: string;
};

const VC_SETTINGS_KEY = "vc_settings_v1";
const DEFAULT_THESIS = "Backing early stage innovative startups with a strong usp";

function readVcSettings(): VcSettings {
  if (typeof window === "undefined") {
    return { founderThesis: DEFAULT_THESIS, dueDiligenceTemplate: "" };
  }
  try {
    const raw = window.localStorage.getItem(VC_SETTINGS_KEY);
    if (!raw) return { founderThesis: DEFAULT_THESIS, dueDiligenceTemplate: "" };
    const parsed = JSON.parse(raw) as Partial<VcSettings>;
    return {
      founderThesis: parsed.founderThesis || DEFAULT_THESIS,
      dueDiligenceTemplate: parsed.dueDiligenceTemplate || "",
    };
  } catch {
    return { founderThesis: DEFAULT_THESIS, dueDiligenceTemplate: "" };
  }
}

export default function DealDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [data, setData] = useState<DealDetail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [dueDiligenceHtml, setDueDiligenceHtml] = useState("");
  const [reportPlaceholderInfo, setReportPlaceholderInfo] = useState<{
    detected: string[];
    resolved: string[];
    unresolved: string[];
  } | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [reanalyzeLoading, setReanalyzeLoading] = useState(false);
  const [reanalyzeError, setReanalyzeError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/deals/${id}`);
        const body = await res.json();
        if (!res.ok) throw new Error(body?.error || "Failed to load deal.");
        setData(body);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load deal.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const full = data?.screenings.find((s) => s.kind === "full");
  const firstPass = data?.screenings.find((s) => s.kind === "first_pass");
  const verdict = (full?.verdict || {}) as Record<string, unknown>;
  const businessSummary =
    typeof verdict.business_summary === "string" && verdict.business_summary.trim().length > 0
      ? verdict.business_summary
      : null;

  async function generateDueDiligenceReport() {
    setReportError("");
    setReportLoading(true);
    setReportPlaceholderInfo(null);
    try {
      const settings = readVcSettings();
      const response = await fetch(`/api/deals/${id}/due-diligence`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          founderThesis: settings.founderThesis,
          template: settings.dueDiligenceTemplate || null,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        report_html?: string;
        error?: string;
        detected_placeholders?: string[];
        resolved_placeholders?: string[];
        unresolved_placeholders?: string[];
      } | null;
      if (!response.ok) throw new Error(body?.error || "Failed to generate due diligence report.");
      setDueDiligenceHtml(body?.report_html || "");
      setReportPlaceholderInfo({
        detected: body?.detected_placeholders || [],
        resolved: body?.resolved_placeholders || [],
        unresolved: body?.unresolved_placeholders || [],
      });
    } catch (e) {
      setReportError(e instanceof Error ? e.message : "Failed to generate due diligence report.");
    } finally {
      setReportLoading(false);
    }
  }

  async function deleteDeal() {
    if (!data || deleteLoading) return;
    setDeleteError("");
    const confirmed = window.confirm(
      "Delete this deal from the database, remove associated blob files, and remove it from RAG? This cannot be undone.",
    );
    if (!confirmed) return;

    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/deals/${id}`, { method: "DELETE" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "Failed to delete deal.");
      router.push("/deals");
      router.refresh();
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Failed to delete deal.");
    } finally {
      setDeleteLoading(false);
    }
  }

  async function reanalyzeDeal() {
    if (!data || reanalyzeLoading) return;
    setReanalyzeError("");
    setReanalyzeLoading(true);
    try {
      const res = await fetch(`/api/deals/${id}/reanalyze`, { method: "POST" });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "Failed to reanalyze deal.");
      const refreshed = await fetch(`/api/deals/${id}`);
      const refreshedBody = await refreshed.json().catch(() => null);
      if (!refreshed.ok) throw new Error(refreshedBody?.error || "Reanalyzed, but failed to refresh deal.");
      setData(refreshedBody);
    } catch (e) {
      setReanalyzeError(e instanceof Error ? e.message : "Failed to reanalyze deal.");
    } finally {
      setReanalyzeLoading(false);
    }
  }

  return (
    <AccessGate>
      <main className="min-h-screen bg-white text-black">
        <VcNav active="/deals" />
        <div className="mx-auto max-w-5xl px-6 py-8">
        <Link href="/deals" className="text-xs uppercase tracking-[0.2em] underline">
          ← Back to deals
        </Link>

        {loading && <p className="mt-6 text-sm">Loading…</p>}
        {error && <p className="mt-6 border border-black p-4 text-sm">{error}</p>}

        {data && (
          <>
            <h1 className="mt-4 text-2xl font-bold">{data.deal.name}</h1>
            <div className="mt-1 text-sm text-black/60">
              {data.deal.source.toUpperCase()} · status: {data.deal.status}
              {data.deal.sender_email ? ` · ${data.deal.sender_email}` : ""}
              {data.deal.stage ? ` · ${data.deal.stage}` : ""}
            </div>
            <div className="mt-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={deleteDeal}
                  disabled={deleteLoading || reanalyzeLoading}
                  className="border border-black bg-white px-3 py-1.5 text-xs uppercase tracking-[0.2em] hover:bg-black hover:text-white disabled:opacity-40"
                >
                  {deleteLoading ? "Deleting..." : "Delete deal"}
                </button>
                <button
                  type="button"
                  onClick={reanalyzeDeal}
                  disabled={reanalyzeLoading || deleteLoading}
                  className="border border-black bg-black px-3 py-1.5 text-xs uppercase tracking-[0.2em] text-white disabled:opacity-40"
                >
                  {reanalyzeLoading ? "Reanalyzing..." : "Reanalyze deal"}
                </button>
              </div>
              {deleteError ? <p className="mt-2 border border-black p-2 text-sm">{deleteError}</p> : null}
              {reanalyzeError ? <p className="mt-2 border border-black p-2 text-sm">{reanalyzeError}</p> : null}
            </div>

            {businessSummary ? (
              <Section title="Business summary">
                <div className="grid gap-3 sm:grid-cols-1">
                  <InteractiveCard title="What the company does">{businessSummary}</InteractiveCard>
                </div>
              </Section>
            ) : null}

            <Section title="First-pass gate">
              <FirstPassCards firstPass={firstPass || null} />
            </Section>

            {full ? (
              <>
                <RecommendationCards full={full} verdict={verdict} />
                <UnitEconomicsCards verdict={verdict} />
                <ScoreCards verdict={verdict} />
                <RedFlagCards verdict={verdict} />
                <StringCards title="Gaps" verdict={verdict} field="gaps" />
                <StringCards title="Questions for founder" verdict={verdict} field="questions_for_founder" />
              </>
            ) : (
              <Section title="Full screening">
                <p className="text-sm text-black/50">
                  {firstPass?.decision === "NO_GO"
                    ? "Deal was passed at first-pass gate — no full report generated."
                    : "No full screening run yet."}
                </p>
              </Section>
            )}

            <Section title="Documents">
              {data.documents.length === 0 ? (
                <p className="text-sm text-black/50">No documents.</p>
              ) : (
                <ul className="text-sm">
                  {data.documents.map((doc) => (
                    <li key={doc.id}>
                      {doc.blob_url ? (
                        <a className="underline" href={doc.blob_url} target="_blank" rel="noreferrer">
                          {doc.file_name}
                        </a>
                      ) : (
                        doc.file_name
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Section>

            <Section title="Due diligence report">
              <div className="mb-3 flex gap-2">
                <button
                  type="button"
                  onClick={generateDueDiligenceReport}
                  disabled={reportLoading}
                  className="border border-black bg-black px-4 py-2 text-xs uppercase tracking-[0.2em] text-white disabled:opacity-40"
                >
                  {reportLoading ? "Generating..." : "Generate report"}
                </button>
                <Link href="/settings" className="border border-black px-4 py-2 text-xs uppercase tracking-[0.2em]">
                  VC settings
                </Link>
              </div>
              {reportError ? <p className="mb-3 border border-black p-2 text-sm">{reportError}</p> : null}
              {reportPlaceholderInfo ? (
                <div className="mb-3 border border-black/20 p-3 text-xs">
                  <p>Detected placeholders: {reportPlaceholderInfo.detected.length}</p>
                  <p>Resolved: {reportPlaceholderInfo.resolved.length}</p>
                  <p>Unresolved: {reportPlaceholderInfo.unresolved.length}</p>
                  {reportPlaceholderInfo.unresolved.length > 0 ? (
                    <p className="mt-1">
                      Unresolved keys: {reportPlaceholderInfo.unresolved.map((key) => `{{${key}}}`).join(", ")}
                    </p>
                  ) : null}
                </div>
              ) : null}
              {dueDiligenceHtml ? (
                <article
                  className="prose max-w-none border border-black/20 p-4 text-sm [&_h1]:mb-4 [&_h1]:mt-5 [&_h1]:text-3xl [&_h1]:font-bold [&_h1:first-child]:mt-0 [&_h2]:mb-3 [&_h2]:mt-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2:first-child]:mt-0 [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:text-xl [&_h3]:font-semibold [&_h3:first-child]:mt-0"
                  dangerouslySetInnerHTML={{ __html: dueDiligenceHtml }}
                />
              ) : (
                <p className="text-sm text-black/60">No report generated yet.</p>
              )}
            </Section>
          </>
        )}
        </div>
      </main>
    </AccessGate>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 border border-black p-4">
      <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.2em]">{title}</h2>
      {children}
    </section>
  );
}

function InteractiveCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <button type="button" className="rounded border border-black p-3 text-left transition hover:bg-black hover:text-white">
      <p className="text-xs uppercase tracking-[0.2em]">{title}</p>
      <div className="mt-2 text-sm">{children}</div>
    </button>
  );
}

function FirstPassCards({ firstPass }: { firstPass: Screening | null }) {
  if (!firstPass) {
    return <p className="text-sm text-black/50">No first-pass run.</p>;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <InteractiveCard title="Decision">
        <span className="font-semibold">{firstPass.decision || "—"}</span>
      </InteractiveCard>
      <InteractiveCard title="Reason">{firstPass.reason || "No reason provided."}</InteractiveCard>
    </div>
  );
}

function RecommendationCards({ full, verdict }: { full: Screening; verdict: Record<string, unknown> }) {
  const rationale = typeof verdict.recommendation_rationale === "string" ? verdict.recommendation_rationale : "";
  return (
    <Section title="Recommendation cards">
      <div className="grid gap-3 sm:grid-cols-2">
        <InteractiveCard title="Recommendation">
          <span className="font-semibold">{full.recommendation || "—"}</span>
        </InteractiveCard>
        <InteractiveCard title="Weighted score">
          <span className="font-semibold">{full.weighted_total_score ?? "—"}/100</span>
        </InteractiveCard>
        {rationale ? <InteractiveCard title="Justification">{rationale}</InteractiveCard> : null}
      </div>
    </Section>
  );
}

function UnitEconomicsCards({ verdict }: { verdict: Record<string, unknown> }) {
  const metrics = (verdict.metrics as Record<string, Record<string, unknown>>) || {};
  const entries = Object.entries(metrics);
  if (entries.length === 0) return null;

  return (
    <Section title="Unit economics cards">
      <div className="grid gap-3 sm:grid-cols-2">
        {entries.map(([metricName, metric]) => {
          const rawValue = metric?.value;
          const unit = typeof metric?.unit === "string" ? metric.unit : "";
          const status = typeof metric?.status === "string" ? metric.status : "N/A";
          const source = typeof metric?.source === "string" ? metric.source : "No source provided";
          const assessment = typeof metric?.assessment === "string" ? metric.assessment : "INSUFFICIENT_DATA";
          const benchmark =
            typeof metric?.stage_benchmark === "string" ? metric.stage_benchmark : "No stage benchmark provided";
          const valueText =
            rawValue === null || rawValue === undefined ? "N/A" : `${String(rawValue)}${unit ? ` ${unit}` : ""}`;
          return (
            <InteractiveCard key={metricName} title={metricName.replace(/_/g, " ")}>
              <p className="font-semibold">{valueText}</p>
              <p className="mt-1 text-black/80">Status: {status}</p>
              <p className="mt-1 text-black/80">Assessment: {assessment}</p>
              <p className="mt-1 text-black/80">Benchmark: {benchmark}</p>
              <p className="mt-1 text-black/80">Source: {source}</p>
            </InteractiveCard>
          );
        })}
      </div>
    </Section>
  );
}

function ScoreCards({ verdict }: { verdict: Record<string, unknown> }) {
  const scores = (verdict.section_scores as Record<string, number | string>) || {};
  const reasoning = (verdict.section_score_reasoning as Record<string, string>) || {};
  const keys = Object.keys(scores);
  if (keys.length === 0) return null;
  return (
    <Section title="Section scores + justifications">
      <div className="grid gap-3 sm:grid-cols-2">
        {keys.map((key) => (
          <InteractiveCard key={key} title={key.replace(/_/g, " ")}>
            <p className="font-semibold">Score: {scores[key]}</p>
            <p className="mt-1 text-black/80">{reasoning[key] || "No justification provided."}</p>
          </InteractiveCard>
        ))}
      </div>
    </Section>
  );
}

function RedFlagCards({ verdict }: { verdict: Record<string, unknown> }) {
  const flags = (verdict.red_flags as { flag?: string; severity?: string; evidence?: string }[]) || [];
  if (!Array.isArray(flags) || flags.length === 0) return null;
  return (
    <Section title="Red flags cards">
      <div className="grid gap-3 sm:grid-cols-2">
        {flags.map((f, i) => (
          <InteractiveCard key={`${f.flag || "flag"}-${i}`} title={`Severity: ${f.severity || "UNKNOWN"}`}>
            <p className="font-semibold">{f.flag || "Unspecified risk"}</p>
            {f.evidence ? <p className="mt-1 text-black/80">{f.evidence}</p> : null}
          </InteractiveCard>
        ))}
      </div>
    </Section>
  );
}

function StringCards({
  title,
  verdict,
  field,
}: {
  title: string;
  verdict: Record<string, unknown>;
  field: string;
}) {
  const items = (verdict[field] as string[]) || [];
  if (!Array.isArray(items) || items.length === 0) return null;
  return (
    <Section title={title}>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item, i) => (
          <InteractiveCard key={`${field}-${i}`} title={`Item ${i + 1}`}>
            {item}
          </InteractiveCard>
        ))}
      </div>
    </Section>
  );
}
