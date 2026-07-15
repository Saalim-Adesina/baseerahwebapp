import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase.mjs";
import { uploadBuffer } from "@/lib/blob.mjs";
import { createScreeningServiceClient } from "@/lib/screening-service-client.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";
import { requirePaidAccess } from "@/lib/access-control.mjs";

const ALLOWED_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp"];

function extOf(name: string) {
  const idx = (name || "").lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

function bufferToBase64(buffer: ArrayBuffer | Uint8Array) {
  return Buffer.from(buffer as Uint8Array).toString("base64");
}

export async function POST(request: Request) {
  try {
    const access = await requirePaidAccess(request);
    if (!access.ok) return access.response;

    if (!isSupabaseConfigured()) {
      return Response.json({ error: "Supabase is not configured." }, { status: 503 });
    }

    const form = await request.formData();
    const dealName = String(form.get("dealName") || "").trim();
    const thesis = String(form.get("thesis") || "").trim() || null;
    const sourceLabel = String(form.get("source") || "manual").trim() || "manual";

    if (!dealName) {
      return Response.json({ error: "Deal name is required." }, { status: 400 });
    }

    const attachments: { fileName: string; base64: string; contentType: string }[] = [];
    for (const [_key, value] of form.entries()) {
      if (typeof value === "string") continue;
      const file = value as File;
      if (!file?.name) continue;
      if (!ALLOWED_EXTENSIONS.includes(extOf(file.name))) continue;
      const buffer = await file.arrayBuffer();
      attachments.push({
        fileName: file.name,
        base64: bufferToBase64(buffer),
        contentType: file.type || "application/octet-stream",
      });
    }

    if (attachments.length === 0) {
      return Response.json({ error: "No screenable files uploaded (PDF/image required)." }, { status: 422 });
    }

    const supabase = getSupabaseAdmin();
    const { data: deal, error: dealErr } = await supabase
      .from("deals")
      .insert({
        name: dealName,
        source: sourceLabel,
        sender_email: null,
        subject: `Manual upload: ${dealName}`,
        status: "new",
        raw_meta: { upload_mode: "manual" },
      })
      .select("id")
      .single();
    if (dealErr) throw new Error(`Supabase insert failed: ${dealErr.message}`);
    const dealId = deal.id as string;

    const uploadedDocuments: { file_name: string; file_data: string; blob_url: string | null }[] = [];
    for (const attachment of attachments) {
      const buffer = Buffer.from(attachment.base64, "base64");
      const blobName = `${dealId}/${attachment.fileName}`;
      const blobUrl = await uploadBuffer(blobName, buffer, attachment.contentType);
      uploadedDocuments.push({
        file_name: attachment.fileName,
        file_data: attachment.base64,
        blob_url: blobUrl,
      });
    }

    const service = createScreeningServiceClient();
    const result = await service.ingest({
      deal_id: dealId,
      documents: uploadedDocuments,
      thesis,
      submission: { name: dealName, sender: "manual_upload" },
    });

    return Response.json({
      deal_id: dealId,
      deal_name: dealName,
      source: sourceLabel,
      first_pass: result.first_pass,
      screened: Boolean(result.full_verdict),
      recommendation: result.full_verdict?.recommendation || null,
      chunks_indexed: result.chunks_indexed,
      documents_processed: result.documents_processed || uploadedDocuments.length,
      persisted: result.persisted,
    });
  } catch (error) {
    return toErrorResponse(error, "Failed to process manual upload.", 500);
  }
}
