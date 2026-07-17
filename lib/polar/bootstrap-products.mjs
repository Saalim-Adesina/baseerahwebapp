import { Polar } from "@polar-sh/sdk";
import { PRODUCT_CATALOG } from "./product-catalog.mjs";

function toCurrencyAmount(amount) {
  return Math.round(amount * 100);
}

function buildProductPayload(plan) {
  const description = [
    plan.target ? `Target: ${plan.target}` : null,
    plan.limits ? `Limits: ${plan.limits}` : null,
    plan.features.length ? `Includes: ${plan.features.join("; ")}` : null,
  ].filter(Boolean).join("\n");

  return {
    name: `${plan.title} · ${plan.segment}`,
    description,
    recurringInterval: "month",
    recurringIntervalCount: 1,
    visibility: "public",
    metadata: {
      plan_slug: plan.slug,
      segment: plan.segment,
      monthly_price: plan.monthlyPrice,
      pilot_fee: plan.pilotFee,
      source: "product-catalog",
    },
    prices: [
      {
        amountType: "fixed",
        priceCurrency: "usd",
        priceAmount: toCurrencyAmount(plan.monthlyPrice),
      },
    ],
  };
}

function toProductArray(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.result)) return response.result;
  if (Array.isArray(response?.result?.items)) return response.result.items;
  return [];
}

export async function bootstrapPolarProducts({ accessToken, server = "sandbox", dryRun = true, polar = null }) {
  const results = [];

  if (dryRun) {
    for (const plan of PRODUCT_CATALOG) {
      results.push({ status: "dry-run", plan, payload: buildProductPayload(plan) });
    }
    return results;
  }

  if (!accessToken) {
    throw new Error("POLAR_ACCESS_TOKEN is required.");
  }

  const client = polar || new Polar({ accessToken, server });
  const listedProducts = await client.products.list({}).catch(() => ({ result: [] }));
  const existingProducts = toProductArray(listedProducts);

  for (const plan of PRODUCT_CATALOG) {
    const payload = buildProductPayload(plan);

    if (dryRun) {
      results.push({ status: "dry-run", plan, payload });
      continue;
    }

    const match = existingProducts.find((product) => product?.metadata?.plan_slug === plan.slug);

    if (match) {
      const updated = await client.products.update({
        id: match.id,
        ...payload,
      });
      results.push({ status: "updated", plan, productId: updated.id });
    } else {
      const created = await client.products.create(payload);
      existingProducts.push(created);
      results.push({ status: "created", plan, productId: created.id });
    }
  }

  return results;
}
