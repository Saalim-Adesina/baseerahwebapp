import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { ACCESS_TOKEN_COOKIE } from "@/lib/access-control.mjs";
import { getSupabaseAdmin } from "@/lib/supabase.mjs";

function getPublicClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set.");
  }

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function ensureBillingProfile(userId: string, email?: string) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return;

  await supabase.from("billing_profiles").upsert(
    {
      user_id: userId,
      email: email || null,
      paid: false,
      tier: "free",
    },
    { onConflict: "user_id" },
  );
}

function buildRedirect(request: NextRequest, message?: string) {
  const url = new URL("/auth", request.url);
  if (message) {
    url.searchParams.set("error", message);
  }
  return url;
}

export async function GET(request: NextRequest) {
  const code = String(request.nextUrl.searchParams.get("code") || "").trim();

  if (!code) {
    const providerError = String(request.nextUrl.searchParams.get("error_description") || "").trim();
    return NextResponse.redirect(buildRedirect(request, providerError || "Missing OAuth callback code."));
  }

  try {
    const supabase = getPublicClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data?.session?.access_token || !data?.user?.id) {
      return NextResponse.redirect(buildRedirect(request, error?.message || "Unable to complete sign-in."));
    }

    await ensureBillingProfile(data.user.id, data.user.email || "");

    const response = NextResponse.redirect(new URL("/", request.url));
    response.cookies.set({
      name: ACCESS_TOKEN_COOKIE,
      value: data.session.access_token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to complete sign-in.";
    return NextResponse.redirect(buildRedirect(request, message));
  }
}
