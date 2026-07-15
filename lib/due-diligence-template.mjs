import { readFile } from "fs/promises";
import path from "path";

export async function loadDefaultDueDiligenceTemplate() {
  const templatePath = path.join(process.cwd(), "screening_service", "data", "templates", "due-diligence-template.md");
  const content = await readFile(templatePath, "utf8");
  if (!content.trim()) {
    throw new Error(`Default due diligence template is empty: ${templatePath}`);
  }
  return content;
}
