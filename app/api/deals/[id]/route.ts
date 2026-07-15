import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";
import { deleteBlobByUrl, deleteBlobsByPrefix, isBlobConfigured } from "@/lib/blob.mjs";
import { requirePaidAccess } from "@/lib/access-control.mjs";

type DealDocumentRow = {
  id: string;
  file_name: string;
  blob_url: string | null;
};

// GET /api/deals/[id] — deal detail with documents and all screening runs.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requirePaidAccess(_request);
    if (!access.ok) return access.response;

    if (!isSupabaseConfigured()) {
      return Response.json({ error: "Supabase is not configured." }, { status: 503 });
    }
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: deal, error } = await supabase.from("deals").select("*").eq("id", id).single();
    if (error) throw new Error(error.message);

    const { data: documents } = await supabase
      .from("deal_documents")
      .select("id,file_name,blob_url,content_type,created_at")
      .eq("deal_id", id)
      .order("created_at", { ascending: true });

    const { data: screenings } = await supabase
      .from("screenings")
      .select("*")
      .eq("deal_id", id)
      .order("created_at", { ascending: false });

    return Response.json({
      deal,
      documents: documents || [],
      screenings: screenings || [],
    });
  } catch (error) {
    return toErrorResponse(error, "Failed to load deal.", 500);
  }
}

// DELETE /api/deals/[id] — remove deal, related records, and blob artifacts.
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requirePaidAccess(_request);
    if (!access.ok) return access.response;

    if (!isSupabaseConfigured()) {
      return Response.json({ error: "Supabase is not configured." }, { status: 503 });
    }
    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: deal, error: dealFetchErr } = await supabase.from("deals").select("id,name").eq("id", id).maybeSingle();
    if (dealFetchErr) throw new Error(dealFetchErr.message);
    if (!deal) {
      return Response.json({ error: "Deal not found." }, { status: 404 });
    }

    const { data: documents, error: docsErr } = await supabase
      .from("deal_documents")
      .select("id,file_name,blob_url")
      .eq("deal_id", id);
    if (docsErr) throw new Error(docsErr.message);

    let deletedBlobCount = 0;
    if (isBlobConfigured()) {
      deletedBlobCount += await deleteBlobsByPrefix(`${id}/`);
      const uniqueUrls = Array.from(
        new Set(((documents || []) as DealDocumentRow[]).map((doc) => doc.blob_url).filter((url): url is string => Boolean(url))),
      );
      for (const blobUrl of uniqueUrls) {
        const deleted = await deleteBlobByUrl(blobUrl);
        if (deleted) deletedBlobCount += 1;
      }
    }

    const { error: deleteErr } = await supabase.from("deals").delete().eq("id", id);
    if (deleteErr) throw new Error(deleteErr.message);

    return Response.json({
      ok: true,
      deleted_deal_id: id,
      deleted_deal_name: deal.name,
      deleted_blob_count: deletedBlobCount,
      removed_from_rag: true,
    });
  } catch (error) {
    return toErrorResponse(error, "Failed to delete deal.", 500);
  }
}
