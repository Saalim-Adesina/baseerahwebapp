import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";
import { DUMMY_FORMS } from "@/lib/forms-config";
import { requirePaidAccess } from "@/lib/access-control.mjs";

type DealRow = {
  source?: string | null;
  raw_meta?: Record<string, unknown> | null;
};
type ScreeningRow = {
  deal_id: string;
};

function resolveFormIdFromDeal(deal: DealRow) {
  const source = (deal.source || "").trim();
  if (source.startsWith("form:")) return source.slice("form:".length);
  const rawMeta = (deal.raw_meta || {}) as Record<string, unknown>;
  const fromMeta = typeof rawMeta.form_id === "string" ? rawMeta.form_id : "";
  return fromMeta || "";
}

export async function GET(request: Request) {
  try {
    const access = await requirePaidAccess(request);
    if (!access.ok) return access.response;

    if (!isSupabaseConfigured()) {
      return Response.json({ forms: DUMMY_FORMS.map((form) => ({ ...form, submission_count: 0, analyzed_count: 0 })), configured: false });
    }
    const supabase = getSupabaseAdmin();
    const { data: deals, error: dealErr } = await supabase.from("deals").select("id,source,raw_meta");
    if (dealErr) throw new Error(dealErr.message);

    const { data: screenings, error: screeningErr } = await supabase.from("screenings").select("deal_id,kind").eq("kind", "full");
    if (screeningErr) throw new Error(screeningErr.message);
    const analyzedDealIds = new Set(((screenings || []) as ScreeningRow[]).map((item) => item.deal_id));

    const dealRows = (deals || []) as (DealRow & { id: string })[];
    const byForm = new Map<string, { submissionCount: number; analyzedCount: number }>();
    for (const form of DUMMY_FORMS) {
      byForm.set(form.id, { submissionCount: 0, analyzedCount: 0 });
    }
    for (const deal of dealRows) {
      const formId = resolveFormIdFromDeal(deal);
      if (!byForm.has(formId)) continue;
      const bucket = byForm.get(formId)!;
      bucket.submissionCount += 1;
      if (analyzedDealIds.has(deal.id)) bucket.analyzedCount += 1;
    }

    const forms = DUMMY_FORMS.map((form) => {
      const bucket = byForm.get(form.id)!;
      return {
        ...form,
        submission_count: bucket.submissionCount,
        analyzed_count: bucket.analyzedCount,
      };
    });

    return Response.json({ forms, configured: true });
  } catch (error) {
    return toErrorResponse(error, "Failed to load forms.", 500);
  }
}
