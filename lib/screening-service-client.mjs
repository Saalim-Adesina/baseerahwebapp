export function createScreeningServiceClient() {
  const baseUrl = (process.env.SCREENING_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

  async function postJson(path, payload) {
    const response = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload || {}),
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(body?.error || `Screening service ${path} failed (${response.status}).`);
    }
    return body;
  }

  return {
    async decks() {
      const response = await fetch(`${baseUrl}/decks`);
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error || "Failed to fetch decks.");
      }
      return body;
    },
    ingest(payload) {
      return postJson("/ingest", payload);
    },
    firstPass(payload) {
      return postJson("/first_pass", payload);
    },
    screen(payload) {
      return postJson("/screen", payload);
    },
    chat(payload) {
      return postJson("/chat", payload);
    },
  };
}
