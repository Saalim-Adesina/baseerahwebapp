import { NextRequest } from "next/server";
import { getAuthState } from "@/lib/access-control.mjs";
import { listPolarCatalogProducts, resolvePolarServer } from "@/lib/polar/runtime-products.mjs";

export async function GET(request: NextRequest) {
  const state = await getAuthState(request);
  if (!state.authenticated || !state.user) {
    return Response.json({ error: "Authentication required.", code: "AUTH_REQUIRED" }, { status: 401 });
  }

  const accessToken = String(process.env.POLAR_ACCESS_TOKEN || "").trim();
  if (!accessToken) {
    return Response.json({ error: "POLAR_ACCESS_TOKEN is not configured." }, { status: 500 });
  }

  try {
    const server = resolvePolarServer();
    const products = await listPolarCatalogProducts({ accessToken, server });

    return Response.json({
      server,
      products,
      sandboxMode: server === "sandbox",
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "Unable to load Polar products.",
      },
      { status: 502 },
    );
  }
}