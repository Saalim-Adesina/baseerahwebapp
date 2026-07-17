import { NextRequest } from "next/server";
import { Polar } from "@polar-sh/sdk";
import { getAuthState } from "@/lib/access-control.mjs";
import { findPolarProductBySlug, resolvePolarServer } from "@/lib/polar/runtime-products.mjs";

function resolveBaseUrl(request: NextRequest) {
  const configured = String(process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (configured) return configured.replace(/\/+$/, "");
  return request.nextUrl.origin;
}

export async function POST(request: NextRequest) {
  const state = await getAuthState(request);
  if (!state.authenticated || !state.user) {
    return Response.json({ error: "Authentication required.", code: "AUTH_REQUIRED" }, { status: 401 });
  }

  const accessToken = String(process.env.POLAR_ACCESS_TOKEN || "").trim();
  if (!accessToken) {
    return Response.json({ error: "POLAR_ACCESS_TOKEN is not configured." }, { status: 500 });
  }

  const body = (await request.json().catch(() => null)) as { planSlug?: string } | null;
  const planSlug = String(body?.planSlug || "").trim();
  if (!planSlug) {
    return Response.json({ error: "A planSlug is required." }, { status: 400 });
  }

  const baseUrl = resolveBaseUrl(request);
  const server = resolvePolarServer();
  const runtimeProduct = await findPolarProductBySlug({ accessToken, slug: planSlug, server }).catch(() => null);
  if (!runtimeProduct) {
    return Response.json({ error: `No Polar product is configured for plan ${planSlug}.` }, { status: 404 });
  }

  const polar = new Polar({
    accessToken,
    server,
  });

  const user = state.user;
  try {
    const checkout = await polar.checkouts.create({
      products: [runtimeProduct.id],
      externalCustomerId: user.id,
      customerEmail: user.email || undefined,
      successUrl: `${baseUrl}/forms?checkout=success&plan=${encodeURIComponent(runtimeProduct.slug)}`,
      returnUrl: `${baseUrl}/forms`,
      metadata: {
        user_id: user.id,
        plan_slug: runtimeProduct.slug,
      },
    });

    return Response.json({
      url: checkout.url,
      checkoutId: checkout.id,
    });
  } catch (error) {
    const details = {
      message: error instanceof Error ? error.message : "Unable to create Polar checkout session.",
      statusCode: typeof error === "object" && error && "statusCode" in error ? (error as { statusCode?: number }).statusCode : undefined,
      body: typeof error === "object" && error && "body" in error ? (error as { body?: string }).body : undefined,
      server,
      productId: runtimeProduct.id,
      planSlug: runtimeProduct.slug,
    };
    return Response.json({ error: details.message, details }, { status: 502 });
  }
}
