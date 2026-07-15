import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { ACCESS_TOKEN_COOKIE } from "@/lib/access-control.mjs";
import { getSupabaseAdmin } from "@/lib/supabase.mjs";

type SessionPayload = {
  email?: string;
  password?: string;
  mode?: "signin" | "signup";
};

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

function setAccessCookie(response: NextResponse, token: string) {
  response.cookies.set({
    name: ACCESS_TOKEN_COOKIE,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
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

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as SessionPayload;
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const mode = body.mode === "signup" ? "signup" : "signin";

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const supabase = getPublicClient();
    const result =
      mode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

    if (result.error) {
      return NextResponse.json({ error: result.error.message }, { status: 401 });
    }

    const token = result.data.session?.access_token;
    const user = result.data.user;

    if (!token || !user?.id) {
      return NextResponse.json(
        { error: "No active session was returned. If email confirmation is enabled, confirm then sign in." },
        { status: 401 },
      );
    }

    await ensureBillingProfile(user.id, user.email || email);

    const response = NextResponse.json({
      ok: true,
      authenticated: true,
      user: { id: user.id, email: user.email || email },
    });
    setAccessCookie(response, token);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create session.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    name: ACCESS_TOKEN_COOKIE,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
