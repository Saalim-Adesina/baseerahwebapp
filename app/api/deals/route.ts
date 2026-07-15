import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";
import { requirePaidAccess } from "@/lib/access-control.mjs";

// GET /api/deals — list deals with their latest full screening verdict summary.
export async function GET(request: Request) {
  try {
    const access = await requirePaidAccess(request);
    if (!access.ok) return access.response;

    if (!isSupabaseConfigured()) {
      return Response.json({ deals: [], configured: false });
    }
    const supabase = getSupabaseAdmin();

    const { data: deals, error } = await supabase
      .from("deals")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const { data: screenings, error: scErr } = await supabase
      .from("screenings")
      .select("deal_id,kind,decision,recommendation,weighted_total_score,reason,created_at")
      .order("created_at", { ascending: false });
    if (scErr) throw new Error(scErr.message);

    const latestByDeal: Record<string, Record<string, (typeof screenings)[number]>> = {};
    for (const s of screenings || []) {
      const bucket = (latestByDeal[s.deal_id] ||= {});
      if (!bucket[s.kind]) bucket[s.kind] = s;
    }

    const enriched = ((deals as { id: string }[]) || []).map((deal) => ({
      ...deal,
      first_pass: latestByDeal[deal.id]?.first_pass || null,
      full: latestByDeal[deal.id]?.full || null,
    }));

    return Response.json({ deals: enriched, configured: true });
  } catch (error) {
    return toErrorResponse(error, "Failed to load deals.", 500);
  }
}
