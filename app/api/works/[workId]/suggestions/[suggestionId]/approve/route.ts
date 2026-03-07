import type { NextRequest } from "next/server";
import { POST as resolveSuggestionPost } from "../route";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ workId: string; suggestionId: string }> },
) {
  const rewrittenRequest = new Request(request.url, {
    method: "POST",
    headers: request.headers,
    body: JSON.stringify({ resolution: "approved" }),
  }) as unknown as NextRequest;

  return resolveSuggestionPost(rewrittenRequest, context);
}
