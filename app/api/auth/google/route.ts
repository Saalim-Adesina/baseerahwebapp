import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function resolveBaseUrl(request: NextRequest) {
  const configured = String(process.env.NEXT_PUBLIC_APP_URL || "").trim();
  if (configured) return configured.replace(/\/+$/, "");
  return request.nextUrl.origin;
}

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

export async function GET(request: NextRequest) {
  try {
    const supabase = getPublicClient();
    const callbackUrl = `${resolveBaseUrl(request)}/auth/callback`;

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: callbackUrl,
      },
    });

    if (error || !data?.url) {
      const reason = encodeURIComponent(error?.message || "Unable to start Google sign-in.");
      return NextResponse.redirect(new URL(`/auth?error=${reason}`, request.url));
    }

    return NextResponse.redirect(data.url);
  } catch (error) {
    const reason = encodeURIComponent(error instanceof Error ? error.message : "Unable to start Google sign-in.");
    return NextResponse.redirect(new URL(`/auth?error=${reason}`, request.url));
  }
}
