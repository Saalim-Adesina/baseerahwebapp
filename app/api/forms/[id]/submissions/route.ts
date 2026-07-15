import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";
import { requirePaidAccess } from "@/lib/access-control.mjs";

type DealRow = {
  id: string;
  name: string;
  status: string;
  source?: string | null;
  raw_meta?: Record<string, unknown> | null;
  created_at?: string;
};

type ScreeningRow = {
  deal_id: string;
  kind: string;
  recommendation?: string | null;
  weighted_total_score?: number | null;
  reason?: string | null;
  created_at?: string;
};

function resolveFormIdFromDeal(deal: DealRow) {
  const source = (deal.source || "").trim();
  if (source.startsWith("form:")) return source.slice("form:".length);
  const rawMeta = (deal.raw_meta || {}) as Record<string, unknown>;
  const fromMeta = typeof rawMeta.form_id === "string" ? rawMeta.form_id : "";
  return fromMeta || "";
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requirePaidAccess(_request);
    if (!access.ok) return access.response;

    if (!isSupabaseConfigured()) {
      return Response.json({ submissions: [], configured: false });
    }
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: deals, error: dealsErr } = await supabase
      .from("deals")
      .select("id,name,status,source,raw_meta,created_at")
      .order("created_at", { ascending: false });
    if (dealsErr) throw new Error(dealsErr.message);

    const filteredDeals = ((deals || []) as DealRow[]).filter((deal) => resolveFormIdFromDeal(deal) === id);
    const ids = filteredDeals.map((deal) => deal.id);
    if (ids.length === 0) {
      return Response.json({ submissions: [], configured: true });
    }

    const { data: screenings, error: screeningErr } = await supabase
      .from("screenings")
      .select("deal_id,kind,recommendation,weighted_total_score,reason,created_at")
      .in("deal_id", ids)
      .order("created_at", { ascending: false });
    if (screeningErr) throw new Error(screeningErr.message);
    const screeningRows = (screenings || []) as ScreeningRow[];

    const latestByDeal = new Map<string, Record<string, ScreeningRow>>();
    for (const row of screeningRows) {
      if (!latestByDeal.has(row.deal_id)) latestByDeal.set(row.deal_id, {});
      const bucket = latestByDeal.get(row.deal_id)!;
      if (!bucket[row.kind]) bucket[row.kind] = row;
    }

    const submissions = filteredDeals.map((deal) => {
      const rawMeta = (deal.raw_meta || {}) as Record<string, unknown>;
      const responses = (rawMeta.responses || {}) as Record<string, unknown>;
      const full = latestByDeal.get(deal.id)?.full || null;
      const firstPass = latestByDeal.get(deal.id)?.first_pass || null;
      return {
        deal_id: deal.id,
        company_name: deal.name,
        submitted_at: deal.created_at,
        status: deal.status,
        first_pass_decision: firstPass?.recommendation || firstPass?.reason || null,
        recommendation: full?.recommendation || null,
        weighted_total_score: full?.weighted_total_score ?? null,
        reason: full?.reason || null,
        responses,
      };
    });

    return Response.json({ submissions, configured: true });
  } catch (error) {
    return toErrorResponse(error, "Failed to load form submissions.", 500);
  }
}

