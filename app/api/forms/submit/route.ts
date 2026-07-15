import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase.mjs";
import { uploadBuffer } from "@/lib/blob.mjs";
import { createScreeningServiceClient } from "@/lib/screening-service-client.mjs";
import { getFormById } from "@/lib/forms-config";
import { toErrorResponse } from "@/lib/route-errors.mjs";

const DEFAULT_THESIS = "Backing early stage innovative startups with a strong usp";

function parseJsonField(value: FormDataEntryValue | null): Record<string, unknown> {
  if (typeof value !== "string" || !value.trim()) return {};
  try {
    const parsed = JSON.parse(value);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export async function POST(request: Request) {
  try {
    if (!isSupabaseConfigured()) {
      return Response.json({ error: "Supabase is not configured." }, { status: 500 });
    }
    const formData = await request.formData();
    const formId = (formData.get("formId") || "").toString().trim();
    const form = getFormById(formId);
    if (!form) {
      return Response.json({ error: "Unknown form." }, { status: 400 });
    }

    const companyName = (formData.get("companyName") || "").toString().trim();
    if (!companyName) {
      return Response.json({ error: "Company name is required." }, { status: 400 });
    }

    const files = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File && entry.size > 0);
    if (!files.length) {
      return Response.json({ error: "Attach at least one file to screen." }, { status: 400 });
    }

    const responses = parseJsonField(formData.get("responses"));
    const founderThesis = (formData.get("founderThesis") || "").toString().trim() || DEFAULT_THESIS;

    const supabase = getSupabaseAdmin();
    const { data: deal, error: dealErr } = await supabase
      .from("deals")
      .insert({
        name: companyName,
        source: `form:${form.id}`,
        sender_email: null,
        subject: `Form submission: ${form.title}`,
        status: "new",
        raw_meta: {
          upload_mode: "form",
          form_id: form.id,
          form_title: form.title,
          responses,
        },
      })
      .select("id")
      .single();
    if (dealErr) throw new Error(dealErr.message);
    const dealId = deal.id as string;

    const uploadedDocs: Array<{ file_name: string; file_data: string; blob_url: string | null }> = [];
    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const blobName = `${dealId}/${file.name || "upload.bin"}`;
      const blobUrl = await uploadBuffer(blobName, buffer, file.type || "application/octet-stream");
      uploadedDocs.push({
        file_name: file.name || "upload.bin",
        file_data: buffer.toString("base64"),
        blob_url: blobUrl,
      });
    }

    const service = createScreeningServiceClient();
    const screening = await service.ingest({
        deal_id: dealId,
        documents: uploadedDocs,
        thesis: founderThesis,
        submission: { name: companyName, sender: "form_submission", form_id: form.id },
      });

    return Response.json({
      ok: true,
      deal_id: dealId,
      source: `form:${form.id}`,
      screening,
    });
  } catch (error) {
    return toErrorResponse(error, "Failed to submit form.", 500);
  }
}
