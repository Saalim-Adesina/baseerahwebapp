function hasScheme(value) {
  return /^https?:\/\//i.test(value);
}

function isLocalHost(value) {
  return /^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(value);
}

export function normalizeConfiguredBaseUrl(input) {
  const raw = String(input || "").trim();
  if (!raw) return "";

  let normalized = raw;
  if (!hasScheme(normalized)) {
    if (normalized.startsWith("//")) {
      normalized = `https:${normalized}`;
    } else {
      const protocol = isLocalHost(normalized) ? "http" : "https";
      normalized = `${protocol}://${normalized}`;
    }
  }

  try {
    return new URL(normalized).toString().replace(/\/+$/, "");
  } catch {
    return "";
  }
}

export function resolveBaseUrl(request, configured = process.env.NEXT_PUBLIC_APP_URL) {
  const normalized = normalizeConfiguredBaseUrl(configured);
  if (normalized) return normalized;
  return request?.nextUrl?.origin || "";
}