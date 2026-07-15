import { getSupabaseAdmin } from "@/lib/supabase.mjs";
import { uploadBuffer } from "@/lib/blob.mjs";
import { createScreeningServiceClient } from "@/lib/screening-service-client.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";

// Inbound email webhook.
//
// Accepts two shapes:
//  1. SendGrid Inbound Parse: multipart/form-data (fields: from, subject, text,
//     attachments, attachment1..N as files). Configure Inbound Parse to POST here.
//  2. Local mock (application/json): { from, subject, text, fileName, fileData(base64), thesis }
//     — used by scripts/send-mock-email.mjs to test without DNS/MX.
//
// Security: if INBOUND_EMAIL_SECRET is set, the request must include it as
// ?secret=... or header x-inbound-secret.

const ALLOWED_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp"];

type Attachment = { fileName: string; base64: string; contentType: string };
type ParsedEmail = {
  from: string;
  subject: string;
  text: string;
  thesis: string | null;
  source: string;
  attachments: Attachment[];
};

function extOf(name: string) {
  const idx = (name || "").lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

function checkSecret(request: Request) {
  const expected = process.env.INBOUND_EMAIL_SECRET;
  if (!expected) return true;
  const url = new URL(request.url);
  const provided = url.searchParams.get("secret") || request.headers.get("x-inbound-secret");
  return provided === expected;
}

function bufferToBase64(buffer: ArrayBuffer | Uint8Array) {
  return Buffer.from(buffer as Uint8Array).toString("base64");
}

async function parseRequest(request: Request): Promise<ParsedEmail> {
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    const json = await request.json();
    const attachments: Attachment[] = [];
    if (Array.isArray(json.attachments)) {
      for (const item of json.attachments) {
        if (!item?.fileData || !item?.fileName) continue;
        attachments.push({
          fileName: String(item.fileName),
          base64: String(item.fileData).replace(/^data:[^;]+;base64,/, ""),
          contentType: item.contentType || "application/pdf",
        });
      }
    } else if (json.fileData && json.fileName) {
      attachments.push({
        fileName: json.fileName,
        base64: String(json.fileData).replace(/^data:[^;]+;base64,/, ""),
        contentType: json.contentType || "application/pdf",
      });
    }
    return {
      from: json.from || "unknown@sender",
      subject: json.subject || "Inbound deal",
      text: json.text || "",
      thesis: json.thesis || null,
      source: json.source || "email",
      attachments,
    };
  }

  // multipart/form-data (SendGrid Inbound Parse)
  const form = await request.formData();
  const attachments: Attachment[] = [];
  for (const [key, value] of form.entries()) {
    if (typeof value !== "string") {
      const file = value as File;
      const buffer = await file.arrayBuffer();
      attachments.push({
        fileName: file.name || key,
        base64: bufferToBase64(buffer),
        contentType: file.type || "application/octet-stream",
      });
    }
  }
  return {
    from: (form.get("from") as string) || "unknown@sender",
    subject: (form.get("subject") as string) || "Inbound deal",
    text: (form.get("text") as string) || "",
    thesis: null,
    source: "email",
    attachments,
  };
}

function extractSenderEmail(from: string) {
  const match = /<([^>]+)>/.exec(from || "");
  return match ? match[1] : (from || "").trim();
}

function dealNameFrom(subject: string, sender: string) {
  const cleaned = (subject || "").replace(/^(re|fwd):\s*/i, "").trim();
  return cleaned || `Deal from ${sender}`;
}

export async function POST(request: Request) {
  try {
    if (!checkSecret(request)) {
      return Response.json({ error: "Invalid inbound secret." }, { status: 401 });
    }

    const email = await parseRequest(request);
    const deckAttachments = email.attachments.filter((a) => ALLOWED_EXTENSIONS.includes(extOf(a.fileName)));

    if (deckAttachments.length === 0) {
      return Response.json(
        { error: "No screenable attachment found (expected PDF or image)." },
        { status: 422 },
      );
    }

    const supabase = getSupabaseAdmin();
    const sender = extractSenderEmail(email.from);
    const name = dealNameFrom(email.subject, sender);

    // 1. Create the deal record (source of truth).
    let dealId = null;
    if (supabase) {
      const { data, error } = await supabase
        .from("deals")
        .insert({
          name,
          source: email.source || "email",
          sender_email: sender,
          subject: email.subject,
          status: "new",
          raw_meta: { body: email.text },
        })
        .select("id")
        .single();
      if (error) throw new Error(`Supabase insert failed: ${error.message}`);
      dealId = data.id;
    }

    // 2. Upload all screenable attachments to blob storage.
    const uploadedDocuments: { file_name: string; file_data: string; blob_url: string | null }[] = [];
    for (const attachment of deckAttachments) {
      const buffer = Buffer.from(attachment.base64, "base64");
      const blobName = `${dealId || Date.now()}/${attachment.fileName}`;
      const blobUrl = await uploadBuffer(blobName, buffer, attachment.contentType);
      uploadedDocuments.push({
        file_name: attachment.fileName,
        file_data: attachment.base64,
        blob_url: blobUrl,
      });
    }

    // 3. Run the ingest pipeline (extract all docs -> first-pass -> [GO] full -> embed).
    const service = createScreeningServiceClient();
    const result = await service.ingest({
      deal_id: dealId,
      documents: uploadedDocuments,
      thesis: email.thesis,
      submission: { name, sender },
    });

    return Response.json({
      deal_id: dealId,
      deal_name: name,
      blob_urls: uploadedDocuments.map((d) => d.blob_url),
      first_pass: result.first_pass,
      screened: Boolean(result.full_verdict),
      recommendation: result.full_verdict?.recommendation || null,
      chunks_indexed: result.chunks_indexed,
      business_summary: result.business_summary || null,
      documents_processed: result.documents_processed || uploadedDocuments.length,
      persisted: result.persisted,
    });
  } catch (error) {
    return toErrorResponse(error, "Failed to ingest inbound email.", 500);
  }
}
