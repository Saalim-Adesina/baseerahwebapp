// Seed script: uploads the dummy deals in screening_service/data/Deals to Azure
// Blob storage (via the inbound-email webhook) and runs the full ingest pipeline
// (extract -> first-pass -> [GO] full screen -> embed) for each, persisting to
// Supabase. Deals are labelled source="form:pre-seed".
//
// Usage:  npm run seed      (or)   node scripts/seed-deals.mjs
//
// Prereqs: Next.js app running (npm run dev) and the Python screening service
// running (uvicorn app.main / app:app). Supabase + Azure env recommended.
//
// Env:
//   APP_URL               (default http://localhost:3000)
//   INBOUND_EMAIL_SECRET  (optional)

import { readFile, readdir, stat } from "node:fs/promises";
import { join, basename, extname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const DEALS_DIR = join(__dirname, "..", "screening_service", "data", "Deals");

const SUPPORTED = [".pdf", ".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp"];
const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
const secret = process.env.INBOUND_EMAIL_SECRET;
const url = `${appUrl}/api/inbound-email${secret ? `?secret=${encodeURIComponent(secret)}` : ""}`;

function mimeFor(file) {
  const ext = extname(file).toLowerCase();
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".bmp") return "image/bmp";
  if (ext === ".tif" || ext === ".tiff") return "image/tiff";
  return "application/octet-stream";
}

function pickScreenableDocs(files) {
  return files.filter((f) => SUPPORTED.includes(extname(f).toLowerCase())).sort();
}

async function main() {
  const entries = await readdir(DEALS_DIR);
  const dealFolders = [];
  for (const entry of entries) {
    const full = join(DEALS_DIR, entry);
    if ((await stat(full)).isDirectory()) dealFolders.push(entry);
  }

  console.log(`Found ${dealFolders.length} deal folders. Seeding via ${url}\n`);

  for (const folder of dealFolders) {
    const folderPath = join(DEALS_DIR, folder);
    const files = await readdir(folderPath);
    const docs = pickScreenableDocs(files);
    if (docs.length === 0) {
      console.log(`- ${folder}: no screenable document, skipping`);
      continue;
    }

    const attachments = [];
    for (const doc of docs) {
      const fileData = (await readFile(join(folderPath, doc))).toString("base64");
      attachments.push({
        fileName: doc,
        fileData,
        contentType: mimeFor(doc),
      });
    }
    process.stdout.write(`- ${folder} (${docs.length} doc${docs.length > 1 ? "s" : ""}) … `);

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          from: `founder@${folder.toLowerCase()}.example`,
          subject: folder,
          source: "form:pre-seed",
          text: `Seed deal: ${folder}`,
          attachments,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        console.log(`FAILED (${res.status}): ${body?.error || "unknown error"}`);
      } else {
        const fp = body.first_pass?.decision || "?";
        const rec = body.recommendation || (body.screened ? "?" : "n/a");
        console.log(`ok — first_pass=${fp}, recommendation=${rec}, chunks=${body.chunks_indexed}`);
      }
    } catch (e) {
      console.log(`ERROR: ${e.message}`);
    }
  }

  console.log("\nDone. Open /vc/deals to review.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
