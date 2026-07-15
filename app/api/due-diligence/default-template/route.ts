import { loadDefaultDueDiligenceTemplate } from "@/lib/due-diligence-template.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";

export async function GET() {
  try {
    const defaultTemplate = await loadDefaultDueDiligenceTemplate();
    return Response.json({ default_template: defaultTemplate });
  } catch (error) {
    return toErrorResponse(error, "Failed to load default due diligence template.", 500);
  }
}

