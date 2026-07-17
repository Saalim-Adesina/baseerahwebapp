import fs from "node:fs";
import path from "node:path";

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "plan";
}

function parsePlanBlock(lines, startIndex, sectionName) {
  const line = lines[startIndex]?.trim();
  const match = line?.match(/^[-]\s+([A-Za-z0-9/\s]+):\s+\$([0-9,]+)\/month$/);
  if (!match) return null;

  const [, title, priceValue] = match;
  const plan = {
    title: title.trim(),
    monthlyPrice: Number(priceValue.replace(/,/g, "")),
    description: `${title.trim()} plan`,
    slug: slugify(title),
    features: [],
    pilotFee: 0,
    segment: sectionName || "unknown",
  };

  let cursor = startIndex + 1;
  while (cursor < lines.length) {
    const nextLine = lines[cursor].trim();
    if (!nextLine) {
      cursor += 1;
      continue;
    }

    if (nextLine.startsWith("- ") && nextLine.includes(": $") && nextLine.includes("/month")) {
      break;
    }

    const targetMatch = nextLine.match(/^[-]\s+Target:\s*(.+)$/);
    if (targetMatch) {
      plan.target = targetMatch[1].trim();
      cursor += 1;
      continue;
    }

    const pilotMatch = nextLine.match(/^[-]\s+Pilot fee:\s+\$([0-9,]+)\s+one-time/);
    if (pilotMatch) {
      plan.pilotFee = Number(pilotMatch[1].replace(/,/g, ""));
      cursor += 1;
      continue;
    }

    const includesMatch = nextLine.match(/^[-]\s+Includes:\s*(.+)$/);
    if (includesMatch) {
      plan.features.push(includesMatch[1].trim());
      cursor += 1;
      continue;
    }

    const limitsMatch = nextLine.match(/^[-]\s+Limits:\s*(.+)$/);
    if (limitsMatch) {
      plan.limits = limitsMatch[1].trim();
      cursor += 1;
      continue;
    }

    cursor += 1;
  }

  return { plan, nextIndex: cursor };
}

export function parsePricingCatalog(filePath = path.join(process.cwd(), "context", "PRICING-CONTEXT.md")) {
  const resolvedPath = path.resolve(filePath);
  const content = fs.readFileSync(resolvedPath, "utf8");
  const lines = content.split(/\r?\n/);

  const catalog = [];
  let currentSection = "unknown";

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;

    const sectionMatch = line.match(/^[-]\s+(Angels|Accelerators|VCs\/Firms)$/);
    if (sectionMatch) {
      currentSection = sectionMatch[1];
      continue;
    }

    const match = line.match(/^[-]\s+([A-Za-z0-9/\s]+):\s+\$([0-9,]+)\/month$/);
    if (!match) continue;

    const parsed = parsePlanBlock(lines, index, currentSection);
    if (parsed) {
      catalog.push(parsed.plan);
      index = parsed.nextIndex - 1;
    }
  }

  return catalog;
}

export function buildPricingCatalog(filePath) {
  const parsed = parsePricingCatalog(filePath);
  return parsed.map((plan) => ({
    ...plan,
    slug: slugify(`${plan.segment}-${plan.title}`),
    metadata: {
      segment: plan.segment,
      title: plan.title,
      monthlyPrice: plan.monthlyPrice,
      pilotFee: plan.pilotFee,
      target: plan.target || "",
      limits: plan.limits || "",
    },
  }));
}
