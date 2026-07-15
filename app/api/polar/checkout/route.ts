import { NextRequest } from "next/server";
import { Polar } from "@polar-sh/sdk";
import { getAuthState } from "@/lib/access-control.mjs";

const DEFAULT_PRODUCT_ID = "35f26291-ffcd-40e1-9d50-e3e31ba34e35";

function resolveBaseUrl(request: NextRequest) {
  const configured = String(process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (configured) return configured.replace(/\/+$/, "");
  return request.nextUrl.origin;
}

function resolvePolarServer() {
  const value = String(process.env.POLAR_SERVER || "sandbox").trim().toLowerCase();
  return value === "production" ? "production" : "sandbox";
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

  const productId = String(process.env.POLAR_PRODUCT_ID || DEFAULT_PRODUCT_ID).trim();
  const baseUrl = resolveBaseUrl(request);
  const server = resolvePolarServer();

  const polar = new Polar({
    accessToken,
    server,
  });

  const user = state.user;
  try {
    const checkout = await polar.checkouts.create({
      products: [productId],
      externalCustomerId: user.id,
      customerEmail: user.email || undefined,
      successUrl: `${baseUrl}/?checkout=success`,
      returnUrl: `${baseUrl}/`,
      metadata: {
        user_id: user.id,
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
      productId,
    };
    return Response.json({ error: details.message, details }, { status: 502 });
  }
}
