import { Polar } from "@polar-sh/sdk";
import { PRODUCT_CATALOG } from "./product-catalog.mjs";

export function resolvePolarServer() {
  const value = String(process.env.POLAR_SERVER || "sandbox").trim().toLowerCase();
  return value === "production" ? "production" : "sandbox";
}

function toProductArray(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.result)) return response.result;
  if (Array.isArray(response?.result?.items)) return response.result.items;
  return [];
}

function sortByCatalogOrder(left, right) {
  const leftIndex = PRODUCT_CATALOG.findIndex((plan) => plan.slug === left.slug);
  const rightIndex = PRODUCT_CATALOG.findIndex((plan) => plan.slug === right.slug);
  return leftIndex - rightIndex;
}

function toRuntimeProduct(product) {
  const slug = product?.metadata?.plan_slug;
  if (!slug) return null;

  const plan = PRODUCT_CATALOG.find((entry) => entry.slug === slug);
  if (!plan) return null;

  return {
    id: product.id,
    slug: plan.slug,
    title: plan.title,
    segment: plan.segment,
    monthlyPrice: plan.monthlyPrice,
    pilotFee: plan.pilotFee,
    target: plan.target,
    limits: plan.limits,
    features: plan.features,
    name: product.name || `${plan.title} · ${plan.segment}`,
    description: product.description || "",
  };
}

export async function listPolarCatalogProducts({ accessToken, server = resolvePolarServer(), polar = null }) {
  if (!accessToken) {
    throw new Error("POLAR_ACCESS_TOKEN is required.");
  }

  const client = polar || new Polar({ accessToken, server });
  const response = await client.products.list({});
  const products = toProductArray(response);

  return products
    .map(toRuntimeProduct)
    .filter(Boolean)
    .sort(sortByCatalogOrder);
}

export async function findPolarProductBySlug({ accessToken, slug, server = resolvePolarServer(), polar = null }) {
  const products = await listPolarCatalogProducts({ accessToken, server, polar });
  return products.find((product) => product.slug === slug) || null;
}