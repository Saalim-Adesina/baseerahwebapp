import { toErrorResponse } from "@/lib/route-errors.mjs";
import { requirePaidAccess } from "@/lib/access-control.mjs";

type ScreeningRequestPayload = {
  deck?: string;
  thesis?: string;
  message?: string;
  startup?: {
    name?: string;
  };
  submission?: Record<string, string>;
  form?: {
    title?: string;
    description?: string;
  };
  fileData?: string;
  fileName?: string;
  outputCurrency?: string;
};

export async function POST(request: Request) {
  try {
    const access = await requirePaidAccess(request);
    if (!access.ok) return access.response;

    const payload = (await request.json()) as ScreeningRequestPayload;
    const serviceUrl = (process.env.SCREENING_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
    const response = await fetch(`${serviceUrl}/screen`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        deck: payload.deck,
        thesis: payload.thesis,
        message: payload.message,
        startup: payload.startup,
        submission: payload.submission,
        form: payload.form,
        file_name: payload.fileName,
        file_data: payload.fileData,
        output_currency: payload.outputCurrency,
      }),
    });

    const body = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(body?.error || `Screening service request failed (${response.status}).`);
    }

    return Response.json(body);
  } catch (error) {
    return toErrorResponse(error, "Failed to run screening analysis.", 502);
  }
}
