// Mock inbound-email sender. Simulates a founder emailing a pitch deck to the
// baseerah.dev inbox by POSTing to the /api/inbound-email webhook the same way
// SendGrid Inbound Parse would (here as JSON for simplicity).
//
// Usage:
//   node scripts/send-mock-email.mjs <path-to-pdf> [--from you@x.com] [--subject "My deal"]
//
// Env:
//   APP_URL               (default http://localhost:3000)
//   INBOUND_EMAIL_SECRET  (optional; appended as ?secret=)

import { readFile } from "node:fs/promises";
import { basename } from "node:path";

function arg(flag, fallback) {
  const i = process.argv.indexOf(flag);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: node scripts/send-mock-email.mjs <path-to-pdf> [--from ..] [--subject ..]");
  process.exit(1);
}

const appUrl = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
const secret = process.env.INBOUND_EMAIL_SECRET;
const url = `${appUrl}/api/inbound-email${secret ? `?secret=${encodeURIComponent(secret)}` : ""}`;

const fileName = basename(filePath);
const subject = arg("--subject", fileName.replace(/\.[^.]+$/, ""));
const from = arg("--from", "founder@startup.example");

const buffer = await readFile(filePath);
const fileData = buffer.toString("base64");

console.log(`Sending "${fileName}" to ${url} (from ${from})…`);

const res = await fetch(url, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ from, subject, text: "Please review our deck.", fileName, fileData }),
});

const body = await res.json().catch(() => null);
console.log(`Status: ${res.status}`);
console.log(JSON.stringify(body, null, 2));
process.exit(res.ok ? 0 : 1);
