import { toErrorResponse } from "@/lib/route-errors.mjs";
import { createScreeningServiceClient } from "@/lib/screening-service-client.mjs";

const client = createScreeningServiceClient();

export async function GET() {
  try {
    const result = await client.decks();
    return Response.json(result);
  } catch (error) {
    return toErrorResponse(error, "Failed to fetch available decks.", 502);
  }
}
