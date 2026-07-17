import process from "node:process";
import nextEnv from "@next/env";
import { bootstrapPolarProducts } from "../lib/polar/bootstrap-products.mjs";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

function parseArgs(argv) {
  const options = {
    dryRun: true,
    format: "table",
    plan: null,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === "--live") options.dryRun = false;
    else if (value === "--format" && argv[index + 1]) options.format = argv[index + 1];
    else if (value === "--plan" && argv[index + 1]) options.plan = argv[index + 1];
  }

  return options;
}

function renderTable(results) {
  const rows = results.map((result) => ({
    slug: result.plan.slug,
    name: result.plan.title,
    segment: result.plan.segment,
    monthlyPrice: `$${result.plan.monthlyPrice}`,
    pilotFee: result.plan.pilotFee ? `$${result.plan.pilotFee}` : "—",
  }));

  const headers = ["slug", "name", "segment", "monthlyPrice", "pilotFee"];
  const widths = headers.map((header) => Math.max(header.length, ...rows.map((row) => String(row[header]).length)));

  const formatRow = (row) => headers.map((header, index) => String(row[header]).padEnd(widths[index])).join("  ");
  console.log(headers.map((header, index) => header.padEnd(widths[index])).join("  "));
  console.log(headers.map((_, index) => "-".repeat(widths[index])).join("  "));
  rows.forEach((row) => console.log(formatRow(row)));
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const accessToken = String(process.env.POLAR_ACCESS_TOKEN || "").trim();

  if (options.format === "json") {
    const results = await bootstrapPolarProducts({ accessToken, dryRun: true });
    console.log(JSON.stringify(results.map((row) => row.payload), null, 2));
    return;
  }

  if (options.format === "env") {
    const plans = (await bootstrapPolarProducts({ accessToken, dryRun: true })).map((row) => row.plan);
    plans.forEach((plan) => {
      console.log(`${plan.slug.toUpperCase().replace(/-/g, "_")}=${plan.slug}`);
    });
    return;
  }

  if (options.dryRun) {
    const results = await bootstrapPolarProducts({ accessToken, dryRun: true });
    console.log(`Dry run: ${results.length} product(s) would be prepared.`);
    renderTable(results);
    return;
  }

  if (!accessToken) {
    throw new Error("POLAR_ACCESS_TOKEN is required when --live is used.");
  }

  const results = await bootstrapPolarProducts({
    accessToken,
    server: process.env.POLAR_SERVER === "production" ? "production" : "sandbox",
    dryRun: false,
  });

  results.forEach((row) => {
    console.log(`${row.status}: ${row.plan.slug} (${row.productId || "dry-run"})`);
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
