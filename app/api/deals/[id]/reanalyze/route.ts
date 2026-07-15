import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase.mjs";
import { readBlobAsBase64ByUrl } from "@/lib/blob.mjs";
import { createScreeningServiceClient } from "@/lib/screening-service-client.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";
import { requirePaidAccess } from "@/lib/access-control.mjs";

type DealRow = {
  id: string;
  name: string;
  sender_email?: string | null;
};

type DocumentRow = {
  id: string;
  file_name: string;
  blob_url?: string | null;
  content_type?: string | null;
};

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requirePaidAccess(_request);
    if (!access.ok) return access.response;

    if (!isSupabaseConfigured()) {
      return Response.json({ error: "Supabase is not configured." }, { status: 503 });
    }

    const { id } = await context.params;
    const supabase = getSupabaseAdmin();

    const { data: deal, error: dealErr } = await supabase
      .from("deals")
      .select("id,name,sender_email")
      .eq("id", id)
      .maybeSingle();
    if (dealErr) throw new Error(dealErr.message);
    if (!deal) {
      return Response.json({ error: "Deal not found." }, { status: 404 });
    }

    const { data: docs, error: docsErr } = await supabase
      .from("deal_documents")
      .select("id,file_name,blob_url,content_type")
      .eq("deal_id", id)
      .order("created_at", { ascending: true });
    if (docsErr) throw new Error(docsErr.message);
    const documents = (docs || []) as DocumentRow[];
    if (!documents.length) {
      return Response.json({ error: "No documents found for this deal." }, { status: 422 });
    }

    const { data: latestWithThesis } = await supabase
      .from("screenings")
      .select("thesis")
      .eq("deal_id", id)
      .not("thesis", "is", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const thesis = latestWithThesis?.thesis || null;

    const ingestDocuments: Array<{ file_name: string; file_data: string; blob_url: string | null }> = [];
    for (const doc of documents) {
      if (!doc.blob_url) continue;
      const base64 = await readBlobAsBase64ByUrl(doc.blob_url);
      if (!base64) {
        return Response.json({ error: `Unable to read blob data for ${doc.file_name}.` }, { status: 500 });
      }
      ingestDocuments.push({
        file_name: doc.file_name,
        file_data: base64,
        blob_url: doc.blob_url || null,
      });
    }

    if (!ingestDocuments.length) {
      return Response.json({ error: "No blob-backed documents available to reanalyze." }, { status: 422 });
    }

    const { error: deleteChunksErr } = await supabase.from("document_chunks").delete().eq("deal_id", id);
    if (deleteChunksErr) throw new Error(deleteChunksErr.message);
    const { error: deleteScreeningsErr } = await supabase.from("screenings").delete().eq("deal_id", id);
    if (deleteScreeningsErr) throw new Error(deleteScreeningsErr.message);
    const { error: deleteDocsErr } = await supabase.from("deal_documents").delete().eq("deal_id", id);
    if (deleteDocsErr) throw new Error(deleteDocsErr.message);
    const { error: resetErr } = await supabase.from("deals").update({ status: "new" }).eq("id", id);
    if (resetErr) throw new Error(resetErr.message);

    const service = createScreeningServiceClient();
    const result = await service.ingest({
      deal_id: id,
      documents: ingestDocuments,
      thesis,
      submission: { name: (deal as DealRow).name, sender: (deal as DealRow).sender_email || "reanalyze" },
    });

    return Response.json({
      ok: true,
      deal_id: id,
      first_pass: result.first_pass,
      recommendation: result.full_verdict?.recommendation || null,
      chunks_indexed: result.chunks_indexed,
      documents_processed: result.documents_processed,
      persisted: result.persisted,
    });
  } catch (error) {
    return toErrorResponse(error, "Failed to reanalyze deal.", 500);
  }
}

