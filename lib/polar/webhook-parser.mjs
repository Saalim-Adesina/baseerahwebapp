function asObject(value) {
  return value && typeof value === "object" ? value : {};
}

function firstString(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
}

function isPaidStatus(status) {
  const normalized = String(status || "").trim().toLowerCase();
  return ["active", "paid", "succeeded", "trialing", "complete", "completed"].includes(normalized);
}

function isUnpaidStatus(status) {
  const normalized = String(status || "").trim().toLowerCase();
  return ["canceled", "cancelled", "unpaid", "expired", "revoked", "failed"].includes(normalized);
}

function eventIndicatesPaid(eventType, status) {
  const type = String(eventType || "").toLowerCase();
  if (isPaidStatus(status)) return true;
  return ["checkout.paid", "payment.succeeded", "order.paid", "subscription.active", "subscription.created", "subscription.updated"].some((token) => type.includes(token));
}

function eventIndicatesUnpaid(eventType, status) {
  const type = String(eventType || "").toLowerCase();
  if (isUnpaidStatus(status)) return true;
  return ["subscription.canceled", "subscription.cancelled", "subscription.expired", "payment.failed"].some((token) => type.includes(token));
}

export function parseWebhook(payload) {
  const data = asObject(payload?.data) || payload;
  const eventType = firstString(payload?.type, payload?.event, payload?.name);
  const customer = asObject(data.customer);
  const metadata = asObject(data.metadata);
  const customerMetadata = asObject(customer.metadata);
  const checkout = asObject(data.checkout);
  const checkoutMetadata = asObject(checkout.metadata);
  const subscription = asObject(data.subscription);
  const subscriptionMetadata = asObject(subscription.metadata);
  const order = asObject(data.order);
  const orderMetadata = asObject(order.metadata);

  const externalUserId = firstString(
    metadata.user_id,
    metadata.external_id,
    customer.external_id,
    customerMetadata.user_id,
    customerMetadata.external_id,
    data.external_id,
    data.customer_external_id,
    checkout.external_id,
    checkoutMetadata.user_id,
  );

  const planSlug = firstString(
    metadata.plan_slug,
    checkoutMetadata.plan_slug,
    subscriptionMetadata.plan_slug,
    orderMetadata.plan_slug,
  );

  const productId = firstString(
    data.product_id,
    checkout.product_id,
    subscription.product_id,
    asObject(order.product).id,
  );

  const email = firstString(customer.email, data.customer_email, data.email);
  const customerId = firstString(customer.id, data.customer_id, data.id);
  const status = firstString(data.status, subscription.status, asObject(order.payment).status);

  const paid = eventIndicatesPaid(eventType, status)
    ? true
    : eventIndicatesUnpaid(eventType, status)
      ? false
      : null;

  return { externalUserId, email, customerId, status, paid, eventType, planSlug, productId };
}
