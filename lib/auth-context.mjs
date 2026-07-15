export function isAuthRequired(setting) {
  const value = String(setting ?? process.env.AUTH_REQUIRED ?? "")
    .trim()
    .toLowerCase();

  return value === "true" || value === "1" || value === "yes" || value === "on";
}

function getHeaderValue(headers, headerName) {
  if (!headers) {
    return "";
  }

  if (typeof headers.get === "function") {
    return headers.get(headerName) || "";
  }

  if (typeof headers[headerName] === "string") {
    return headers[headerName];
  }

  return "";
}

export function getClientPrincipal(headers) {
  const encodedPrincipal = getHeaderValue(headers, "x-ms-client-principal");
  if (!encodedPrincipal) {
    return null;
  }

  try {
    const decoded = Buffer.from(encodedPrincipal, "base64").toString("utf8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

export function isAuthenticated(headers, setting) {
  const principal = getClientPrincipal(headers);
  return Boolean(principal?.userId && principal?.userDetails);
}
