import { NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase.mjs";
import { parseWebhook } from "@/lib/polar/webhook-parser.mjs";
import { getCatalogPlan } from "@/lib/polar/product-catalog.mjs";

function firstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

export async function POST(request: NextRequest) {
  try {
    const expectedSecret = String(process.env.POLAR_WEBHOOK_SECRET || "").trim();
    if (expectedSecret) {
      const provided = firstString(
        request.headers.get("x-polar-webhook-secret"),
        request.headers.get("authorization")?.replace(/^Bearer\s+/i, ""),
      );
      if (provided !== expectedSecret) {
        return Response.json({ error: "Unauthorized webhook." }, { status: 401 });
      }
    }

    const payload = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!payload) {
      return Response.json({ error: "Invalid webhook payload." }, { status: 400 });
    }

    const parsed = parseWebhook(payload);
    const externalUserId = parsed.externalUserId;
    const email = parsed.email;
    const customerId = parsed.customerId;
    const paid = parsed.paid;
    const planSlug = parsed.planSlug;

    if (!externalUserId && !email) {
      return Response.json({ ok: true, ignored: true, reason: "No user mapping found in webhook payload." });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return Response.json({ error: "Supabase is not configured." }, { status: 503 });
    }

    let userId = externalUserId;
    if (!userId && email) {
      const { data: profileMatch } = await supabase
        .from("billing_profiles")
        .select("user_id")
        .eq("email", email)
        .maybeSingle();
      userId = firstString(profileMatch?.user_id);
    }

    if (!userId) {
      return Response.json({ ok: true, ignored: true, reason: "Unable to map webhook to a user id." });
    }

    const update: Record<string, unknown> = {
      user_id: userId,
      email: email || null,
      polar_customer_id: customerId || null,
      updated_at: new Date().toISOString(),
    };
    if (paid !== null) {
      if (paid) {
        if (planSlug) {
          const matchedPlan = getCatalogPlan(planSlug);
          if (!matchedPlan) {
            return Response.json(
              {
                ok: true,
                ignored: true,
                reason: `Webhook plan ${planSlug} is not in PRODUCT_CATALOG.`,
              },
              { status: 202 },
            );
          }
          update.tier = matchedPlan.slug;
        } else {
          update.tier = "business_analyst_paid";
        }
        update.paid = true;
      } else {
        update.paid = false;
        update.tier = "free";
      }
    }

    const { error } = await supabase.from("billing_profiles").upsert(update, { onConflict: "user_id" });
    if (error) {
      throw new Error(error.message);
    }

    return Response.json({ ok: true, user_id: userId, paid });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Webhook processing failed." },
      { status: 500 },
    );
  }
}
