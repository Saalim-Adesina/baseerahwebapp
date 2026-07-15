import { createClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase.mjs";

export const ACCESS_TOKEN_COOKIE = "sb-access-token";

let cachedPublicClient = null;

function truthy(value) {
  const normalized = String(value ?? "").trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes" || normalized === "on";
}

function parseCookie(headerValue) {
  if (!headerValue) return {};
  return Object.fromEntries(
    headerValue
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const idx = part.indexOf("=");
        if (idx < 0) return [part, ""];
        const key = part.slice(0, idx).trim();
        const value = part.slice(idx + 1).trim();
        try {
          return [key, decodeURIComponent(value)];
        } catch {
          return [key, value];
        }
      }),
  );
}

function readCookie(headers, key) {
  const cookieHeader = typeof headers?.get === "function" ? headers.get("cookie") || "" : "";
  const all = parseCookie(cookieHeader);
  return all[key] || "";
}

function getPublicSupabase() {
  if (cachedPublicClient) return cachedPublicClient;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    return null;
  }

  cachedPublicClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedPublicClient;
}

function billingBypassEnabled() {
  return truthy(process.env.PAID_FEATURES_TEST_BYPASS);
}

async function getBillingRecord(userId, email) {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return { paid: false, tier: "free" };
  }

  const { data, error } = await supabase
    .from("billing_profiles")
    .select("paid,tier")
    .eq("user_id", userId)
    .maybeSingle();

  if (error && error.code !== "PGRST116") {
    throw new Error(`Billing profile lookup failed: ${error.message}`);
  }

  if (!data) {
    await supabase.from("billing_profiles").upsert(
      {
        user_id: userId,
        email: email || null,
        paid: false,
        tier: "free",
      },
      { onConflict: "user_id" },
    );
    return { paid: false, tier: "free" };
  }

  return {
    paid: Boolean(data.paid),
    tier: data.tier || (data.paid ? "business_analyst_paid" : "free"),
  };
}

export async function getAuthState(request) {
  const token = readCookie(request.headers, ACCESS_TOKEN_COOKIE);
  if (!token) {
    return { authenticated: false, paid: false, tier: "free", testModeBypass: false };
  }

  const supabasePublic = getPublicSupabase();
  if (!supabasePublic) {
    return {
      authenticated: false,
      paid: false,
      tier: "free",
      testModeBypass: false,
      error: "Supabase URL/publishable key not configured.",
    };
  }

  const { data, error } = await supabasePublic.auth.getUser(token);
  if (error || !data?.user) {
    return { authenticated: false, paid: false, tier: "free", testModeBypass: false };
  }

  const user = data.user;
  const testModeBypass = billingBypassEnabled();
  if (testModeBypass) {
    return {
      authenticated: true,
      user,
      paid: true,
      tier: "test_paid",
      testModeBypass: true,
    };
  }

  const billing = await getBillingRecord(user.id, user.email || null);
  return {
    authenticated: true,
    user,
    paid: billing.paid,
    tier: billing.tier,
    testModeBypass: false,
  };
}

export async function requireAuthenticated(request) {
  const state = await getAuthState(request);
  if (!state.authenticated) {
    return {
      ok: false,
      response: Response.json({ error: "Authentication required.", code: "AUTH_REQUIRED" }, { status: 401 }),
    };
  }
  return { ok: true, state };
}

export async function requirePaidAccess(request) {
  const auth = await requireAuthenticated(request);
  if (!auth.ok) return auth;

  if (!auth.state) {
    return {
      ok: false,
      response: Response.json({ error: "Authentication state missing.", code: "AUTH_REQUIRED" }, { status: 401 }),
    };
  }

  const state = auth.state;

  if (!state.paid) {
    return {
      ok: false,
      response: Response.json(
        {
          error: "Payment required to access this feature.",
          code: "PAYMENT_REQUIRED",
          tier: state.tier,
        },
        { status: 402 },
      ),
    };
  }

  return auth;
}
