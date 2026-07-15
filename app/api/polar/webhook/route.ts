import { NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase.mjs";

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function firstString(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

function isPaidStatus(status: string) {
  const normalized = status.trim().toLowerCase();
  return ["active", "paid", "succeeded", "trialing", "complete", "completed"].includes(normalized);
}

function isUnpaidStatus(status: string) {
  const normalized = status.trim().toLowerCase();
  return ["canceled", "cancelled", "unpaid", "expired", "revoked", "failed"].includes(normalized);
}

function eventIndicatesPaid(eventType: string, status: string) {
  const type = eventType.toLowerCase();
  if (isPaidStatus(status)) return true;
  return (
    type.includes("checkout.paid") ||
    type.includes("payment.succeeded") ||
    type.includes("order.paid") ||
    type.includes("subscription.active") ||
    type.includes("subscription.created") ||
    type.includes("subscription.updated")
  );
}

function eventIndicatesUnpaid(eventType: string, status: string) {
  const type = eventType.toLowerCase();
  if (isUnpaidStatus(status)) return true;
  return (
    type.includes("subscription.canceled") ||
    type.includes("subscription.cancelled") ||
    type.includes("subscription.expired") ||
    type.includes("payment.failed")
  );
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

    const data = asObject(payload.data) || payload;
    const eventType = firstString(payload.type, payload.event, payload.name);
    const customer = asObject(data.customer);
    const metadata = asObject(data.metadata);
    const customerMetadata = asObject(customer.metadata);

    const externalUserId = firstString(
      metadata.user_id,
      metadata.external_id,
      customer.external_id,
      customerMetadata.user_id,
      customerMetadata.external_id,
      data.external_id,
      data.customer_external_id,
      asObject(data.checkout).external_id,
      asObject(asObject(data.checkout).metadata).user_id,
    );

    const email = firstString(customer.email, data.customer_email, data.email);
    const customerId = firstString(customer.id, data.customer_id, data.id);
    const status = firstString(
      data.status,
      asObject(data.subscription).status,
      asObject(asObject(data.order).payment).status,
    );

    const paid = eventIndicatesPaid(eventType, status)
      ? true
      : eventIndicatesUnpaid(eventType, status)
        ? false
        : null;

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
      update.paid = paid;
      update.tier = paid ? "business_analyst_paid" : "free";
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
