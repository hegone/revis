import type { NextRequest } from "next/server";
import { z } from "zod";
import { resolveSuggestionInputSchema } from "@/core/types/codex";
import {
  createTypedErrorResponse,
  createValidationErrorResponse,
  mapServiceErrorToStatus,
} from "@/core/utils/api-route-helpers";
import { logger } from "@/core/utils/logger";
import { resolveSuggestionAction } from "@/features/codex/actions";

const suggestionParamsSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  suggestionId: z.string().uuid("제안 ID 형식이 올바르지 않습니다."),
});

const resolveSuggestionBodySchema = z.object({
  resolution: z.enum(["approved", "rejected"]),
});

const modifySuggestionBodySchema = z.object({
  modifiedPayload: z.record(z.string(), z.unknown()),
});

async function parseJsonBody(request: NextRequest) {
  try {
    return await request.json();
  } catch (error: unknown) {
    logger.warn(
      "suggestions_route.parse_json_body.failed",
      { url: request.url, method: request.method },
      error,
    );
    return null;
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ workId: string; suggestionId: string }> },
) {
  const params = await context.params;
  const parsedParams = suggestionParamsSchema.safeParse(params);
  if (!parsedParams.success) {
    return createValidationErrorResponse(
      parsedParams.error.issues[0]?.message ?? "요청 파라미터가 올바르지 않습니다.",
    );
  }

  const rawBody = await parseJsonBody(request);
  if (rawBody === null) {
    return createValidationErrorResponse("요청 본문 형식이 올바르지 않습니다.");
  }

  const parsedBody = resolveSuggestionBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return createValidationErrorResponse(
      parsedBody.error.issues[0]?.message ?? "요청 본문이 올바르지 않습니다.",
    );
  }

  const inputParseResult = resolveSuggestionInputSchema.safeParse({
    workId: parsedParams.data.workId,
    suggestionId: parsedParams.data.suggestionId,
    resolution: parsedBody.data.resolution,
  });
  if (!inputParseResult.success) {
    return createValidationErrorResponse(
      inputParseResult.error.issues[0]?.message ?? "요청 본문이 올바르지 않습니다.",
    );
  }

  const result = await resolveSuggestionAction(inputParseResult.data);
  if (!result.success) {
    return createTypedErrorResponse(mapServiceErrorToStatus(result.error.code), result.error);
  }

  return Response.json({ data: result.data }, { status: 200 });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ workId: string; suggestionId: string }> },
) {
  const params = await context.params;
  const parsedParams = suggestionParamsSchema.safeParse(params);
  if (!parsedParams.success) {
    return createValidationErrorResponse(
      parsedParams.error.issues[0]?.message ?? "요청 파라미터가 올바르지 않습니다.",
    );
  }

  const rawBody = await parseJsonBody(request);
  if (rawBody === null) {
    return createValidationErrorResponse("요청 본문 형식이 올바르지 않습니다.");
  }

  const parsedBody = modifySuggestionBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return createValidationErrorResponse(
      parsedBody.error.issues[0]?.message ?? "요청 본문이 올바르지 않습니다.",
    );
  }

  const inputParseResult = resolveSuggestionInputSchema.safeParse({
    workId: parsedParams.data.workId,
    suggestionId: parsedParams.data.suggestionId,
    resolution: "modified",
    modifiedPayload: parsedBody.data.modifiedPayload,
  });
  if (!inputParseResult.success) {
    return createValidationErrorResponse(
      inputParseResult.error.issues[0]?.message ?? "요청 본문이 올바르지 않습니다.",
    );
  }

  const result = await resolveSuggestionAction(inputParseResult.data);
  if (!result.success) {
    return createTypedErrorResponse(mapServiceErrorToStatus(result.error.code), result.error);
  }

  return Response.json({ data: result.data }, { status: 200 });
}
