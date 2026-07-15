import { createScreeningServiceClient } from "@/lib/screening-service-client.mjs";
import { toErrorResponse } from "@/lib/route-errors.mjs";
import { requirePaidAccess } from "@/lib/access-control.mjs";

type ChatPayload = {
  question?: string;
  dealId?: string;
  conversation?: string;
  history?: { role: string; content: string }[];
};

// POST /api/chat — RAG chatbot over indexed deals (proxies to the Python service).
export async function POST(request: Request) {
  try {
    const access = await requirePaidAccess(request);
    if (!access.ok) return access.response;

    const payload = (await request.json()) as ChatPayload;
    if (!payload.question || !payload.question.trim()) {
      return Response.json({ error: "A question is required." }, { status: 400 });
    }

    const service = createScreeningServiceClient();
    const result = await service.chat({
      question: payload.question,
      deal_id: payload.dealId || null,
      conversation: payload.conversation || "default",
      history: payload.history || null,
      persist: true,
    });

    return Response.json(result);
  } catch (error) {
    return toErrorResponse(error, "Failed to answer the question.", 502);
  }
}
