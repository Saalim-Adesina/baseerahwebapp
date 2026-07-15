export function toErrorResponse(error, fallbackMessage = "Something went wrong.", status = 500) {
  const message = error instanceof Error ? error.message : fallbackMessage;
  return Response.json({ error: message }, { status });
}
