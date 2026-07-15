import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";
import { loadDefaultDueDiligenceTemplate } from "@/lib/due-diligence-template.mjs";
import { marked } from "marked";
import { requirePaidAccess } from "@/lib/access-control.mjs";

type DueDiligencePayload = {
  template?: string | null;
  founderThesis?: string | null;
};

type ScreeningRow = {
  kind?: string | null;
  decision?: string | null;
  recommendation?: string | null;
  weighted_total_score?: number | null;
  reason?: string | null;
  verdict?: Record<string, unknown> | null;
};

type DocumentRow = {
  file_name: string;
  blob_url?: string | null;
};

type JsonObject = Record<string, unknown>;

function listToMarkdown(items: string[]) {
  if (!items.length) return "- None identified.";
  return items.map((item) => `- ${item}`).join("\n");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function listToHtml(items: string[]) {
  if (!items.length) return "<p>None identified.</p>";
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function redFlagsToMarkdown(items: { flag?: string; severity?: string; evidence?: string }[]) {
  if (!items.length) return "- None identified.";
  return items
    .map((item) => {
      const severity = item.severity || "UNKNOWN";
      const flag = item.flag || "Unspecified risk";
      const evidence = item.evidence ? ` Evidence: ${item.evidence}` : "";
      return `- [${severity}] ${flag}.${evidence}`;
    })
    .join("\n");
}

function redFlagsToHtml(items: { flag?: string; severity?: string; evidence?: string }[]) {
  if (!items.length) return "<p>None identified.</p>";
  return `<ul>${items
    .map((item) => {
      const severity = escapeHtml(item.severity || "UNKNOWN");
      const flag = escapeHtml(item.flag || "Unspecified risk");
      const evidence = item.evidence ? ` Evidence: ${escapeHtml(item.evidence)}` : "";
      return `<li><strong>[${severity}]</strong> ${flag}.${evidence}</li>`;
    })
    .join("")}</ul>`;
}

function metricsToMarkdown(metrics: Record<string, Record<string, unknown>>) {
  const rows = Object.entries(metrics || {});
  if (!rows.length) return "- No unit economics metrics available.";
  return rows
    .map(([key, value]) => {
      const metricValue = value?.value === null || value?.value === undefined ? "N/A" : String(value.value);
      const unit = typeof value?.unit === "string" && value.unit ? ` ${value.unit}` : "";
      const assessment = typeof value?.assessment === "string" ? value.assessment : "INSUFFICIENT_DATA";
      const source = typeof value?.source === "string" ? value.source : "No source";
      return `- ${key.replace(/_/g, " ")}: ${metricValue}${unit} | assessment: ${assessment} | source: ${source}`;
    })
    .join("\n");
}
function metricsToHtml(metrics: Record<string, Record<string, unknown>>) {
  const rows = Object.entries(metrics || {});
  if (!rows.length) return "<p>No unit economics metrics available.</p>";
  const items = rows.map(([key, value]) => {
    const metricValue = value?.value === null || value?.value === undefined ? "N/A" : String(value.value);
    const unit = typeof value?.unit === "string" && value.unit ? ` ${value.unit}` : "";
    const assessment = typeof value?.assessment === "string" ? value.assessment : "INSUFFICIENT_DATA";
    const source = typeof value?.source === "string" ? value.source : "No source";
    return `<li><strong>${escapeHtml(key.replace(/_/g, " "))}:</strong> ${escapeHtml(
      `${metricValue}${unit}`,
    )} | assessment: ${escapeHtml(assessment)} | source: ${escapeHtml(source)}</li>`;
  });
  return `<ul>${items.join("")}</ul>`;
}

function sectionJustificationsTableHtml(
  sectionScores: Record<string, unknown>,
  sectionReasoning: Record<string, unknown>,
) {
  const keys = Array.from(
    new Set([...Object.keys(sectionScores || {}), ...Object.keys(sectionReasoning || {})]),
  );
  if (!keys.length) return "<p>No section justifications available.</p>";
  const rows = keys
    .map((key) => {
      const section = escapeHtml(key.replace(/_/g, " "));
      const score = escapeHtml(
        sectionScores[key] === null || sectionScores[key] === undefined ? "N/A" : String(sectionScores[key]),
      );
      const reasoning = escapeHtml(
        sectionReasoning[key] === null || sectionReasoning[key] === undefined
          ? "No justification provided."
          : String(sectionReasoning[key]),
      );
      return `<tr><td>${section}</td><td>${score}</td><td>${reasoning}</td></tr>`;
    })
    .join("");
  return `<table><thead><tr><th>Section</th><th>Score</th><th>Justification</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function getByPath(source: unknown, path: string): unknown {
  if (!source || !path) return undefined;
  const parts = path.split(".").filter(Boolean);
  let current: unknown = source;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

function normalizeTemplateValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) {
    if (value.length === 0) return "";
    if (value.every((item) => typeof item === "string")) {
      return listToMarkdown(value as string[]);
    }
    return "";
  }
  return "";
}

function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{\{\s*[^}]+\s*\}\}/g) || [];
  return Array.from(new Set(matches.map((token) => token.replace(/[{}]/g, "").trim()))).sort();
}

function stripInstructionLines(template: string): string {
  return template
    .split(/\r?\n/)
    .filter((line) => !/^\s*\[[^\]]*\]\s*$/.test(line))
    .join("\n");
}

function renderTemplate(
  template: string,
  values: Record<string, string>,
  context: Record<string, unknown>,
): { rendered: string; resolved: string[]; unresolved: string[] } {
  const resolved = new Set<string>();
  const unresolved = new Set<string>();

  const rendered = template.replace(/\{\{\s*([^}]+)\s*\}\}/g, (match, rawKey: string) => {
    const key = rawKey.trim();
    if (Object.prototype.hasOwnProperty.call(values, key)) {
      resolved.add(key);
      return values[key] || "";
    }
    const pathValue = getByPath(context, key);
    if (pathValue !== undefined) {
      resolved.add(key);
      return normalizeTemplateValue(pathValue);
    }
    unresolved.add(key);
    return match;
  });

  return {
    rendered,
    resolved: Array.from(resolved).sort(),
    unresolved: Array.from(unresolved).sort(),
  };
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const access = await requirePaidAccess(request);
    if (!access.ok) return access.response;

    if (!isSupabaseConfigured()) {
      return Response.json({ error: "Supabase is not configured." }, { status: 503 });
    }
    const payload = (await request.json().catch(() => ({}))) as DueDiligencePayload;
    const routeParams = (await context.params) as { id: string };
    const id = routeParams.id;
    const supabase = getSupabaseAdmin();

    const { data: deal, error: dealErr } = await supabase.from("deals").select("*").eq("id", id).single();
    if (dealErr) throw new Error(dealErr.message);

    const { data: screenings, error: screeningErr } = await supabase
      .from("screenings")
      .select("*")
      .eq("deal_id", id)
      .order("created_at", { ascending: false });
    if (screeningErr) throw new Error(screeningErr.message);

    const { data: documents, error: docsErr } = await supabase
      .from("deal_documents")
      .select("file_name,blob_url,created_at")
      .eq("deal_id", id)
      .order("created_at", { ascending: true });
    if (docsErr) throw new Error(docsErr.message);

    const screeningRows = ((screenings || []) as ScreeningRow[]) || [];
    const firstPass = screeningRows.find((item: ScreeningRow) => item.kind === "first_pass");
    const full = screeningRows.find((item: ScreeningRow) => item.kind === "full");
    const verdict = (full?.verdict || {}) as Record<string, unknown>;

    const unitEconomicsMarkdown = metricsToMarkdown(
      ((verdict.metrics as Record<string, Record<string, unknown>>) || {}) as Record<string, Record<string, unknown>>,
    );
    const redFlagsMarkdown = redFlagsToMarkdown(
      ((verdict.red_flags as { flag?: string; severity?: string; evidence?: string }[]) || []) as {
        flag?: string;
        severity?: string;
        evidence?: string;
      }[],
    );
    const gapsMarkdown = listToMarkdown((verdict.gaps as string[]) || []);
    const questionsMarkdown = listToMarkdown((verdict.questions_for_founder as string[]) || []);
    const documentsMarkdown = listToMarkdown(
      ((documents || []) as DocumentRow[]).map((doc: DocumentRow) =>
        doc.blob_url ? `${doc.file_name} (${doc.blob_url})` : doc.file_name,
      ),
    );

    const generatedAt = new Date().toISOString();
    const founderThesis =
      (payload.founderThesis || "").trim() || "Backing early stage innovative startups with a strong usp";
    const businessSummary =
      (typeof verdict.business_summary === "string" && verdict.business_summary) ||
      "Business summary unavailable from current screening output.";

    const values: Record<string, string> = {
      company_name: (deal?.name as string) || "Unknown company",
      deal_name: (deal?.name as string) || "Unknown company",
      deal_id: String(id),
      generated_at: generatedAt,
      founder_thesis: founderThesis,
      business_summary: businessSummary,
      first_pass_decision: (firstPass?.decision as string) || "N/A",
      first_pass_reason: (firstPass?.reason as string) || "N/A",
      recommendation: (full?.recommendation as string) || ((full?.decision as string) || "N/A"),
      weighted_total_score:
        full?.weighted_total_score === null || full?.weighted_total_score === undefined
          ? "N/A"
          : `${String(full.weighted_total_score)}/100`,
      inferred_stage: (typeof verdict.inferred_stage === "string" && verdict.inferred_stage) || (deal?.stage as string) || "N/A",
      unit_economics_markdown: unitEconomicsMarkdown,
      unit_economics_html: metricsToHtml(
        ((verdict.metrics as Record<string, Record<string, unknown>>) || {}) as Record<string, Record<string, unknown>>,
      ),
      red_flags_markdown: redFlagsMarkdown,
      red_flags_html: redFlagsToHtml(((verdict.red_flags as { flag?: string; severity?: string; evidence?: string }[]) || []) as {
        flag?: string;
        severity?: string;
        evidence?: string;
      }[]),
      gaps_markdown: gapsMarkdown,
      gaps_html: listToHtml((verdict.gaps as string[]) || []),
      questions_markdown: questionsMarkdown,
      questions_html: listToHtml((verdict.questions_for_founder as string[]) || []),
      documents_markdown: documentsMarkdown,
      documents_html: listToHtml(
        ((documents || []) as DocumentRow[]).map((doc: DocumentRow) =>
          doc.blob_url ? `${doc.file_name} (${doc.blob_url})` : doc.file_name,
        ),
      ),
      documents_count: String((documents || []).length),
      recommendation_rationale:
        (typeof verdict.recommendation_rationale === "string" && verdict.recommendation_rationale) || "N/A",
      stage_inference_reasoning:
        (typeof verdict.stage_inference_reasoning === "string" && verdict.stage_inference_reasoning) || "N/A",
      thesis_match:
        (typeof (verdict.thesis_gate as JsonObject | undefined)?.thesis_match === "string" &&
          ((verdict.thesis_gate as JsonObject).thesis_match as string)) ||
        "N/A",
      thesis_reasoning:
        (typeof (verdict.thesis_gate as JsonObject | undefined)?.reasoning === "string" &&
          ((verdict.thesis_gate as JsonObject).reasoning as string)) ||
        "N/A",
      section_scores_markdown: listToMarkdown(
        Object.entries((verdict.section_scores as JsonObject) || {}).map(
          ([key, value]) => `${key.replace(/_/g, " ")}: ${String(value)}`,
        ),
      ),
      section_reasoning_markdown: listToMarkdown(
        Object.entries((verdict.section_score_reasoning as JsonObject) || {}).map(
          ([key, value]) => `${key.replace(/_/g, " ")}: ${String(value)}`,
        ),
      ),
      section_justifications_table_html: sectionJustificationsTableHtml(
        (verdict.section_scores as JsonObject) || {},
        (verdict.section_score_reasoning as JsonObject) || {},
      ),
    };

    const defaultTemplate = await loadDefaultDueDiligenceTemplate();
    const template = (payload.template || "").trim() || defaultTemplate;
    const templateWithoutInstructions = stripInstructionLines(template);
    const templateContext: Record<string, unknown> = {
      deal: deal || {},
      first_pass: firstPass || {},
      full_screening: full || {},
      verdict,
      documents: documents || [],
      generated_at: generatedAt,
      founder_thesis: founderThesis,
      business_summary: businessSummary,
    };
    const detectedPlaceholders = extractPlaceholders(templateWithoutInstructions);
    const rendered = renderTemplate(templateWithoutInstructions, values, templateContext);
    const reportTemplateRendered = rendered.rendered.trim();
    const reportHtml = await Promise.resolve(marked.parse(reportTemplateRendered));

    return Response.json({
      deal_id: id,
      report_html: reportHtml,
      template_used: (payload.template || "").trim() ? "custom" : "default",
      default_template: defaultTemplate,
      detected_placeholders: detectedPlaceholders,
      resolved_placeholders: rendered.resolved,
      unresolved_placeholders: rendered.unresolved,
      supported_placeholders: Object.keys(values).sort(),
      supported_path_roots: ["deal.*", "first_pass.*", "full_screening.*", "verdict.*", "documents.*"],
    });
  } catch (error) {
    return toErrorResponse(error, "Failed to generate due diligence report.", 500);
  }
}
