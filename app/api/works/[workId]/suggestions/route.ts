import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  listPendingSuggestionsInputSchema,
  suggestionTypeSchema,
} from "@/core/types/codex";
import {
  createTypedErrorResponse,
  createValidationErrorResponse,
  mapServiceErrorToStatus,
} from "@/core/utils/api-route-helpers";
import { listPendingSuggestionsAction } from "@/features/codex/actions";

const suggestionListParamsSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
});

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ workId: string }> },
) {
  const params = await context.params;
  const parsedParams = suggestionListParamsSchema.safeParse(params);
  if (!parsedParams.success) {
    return createValidationErrorResponse(
      parsedParams.error.issues[0]?.message ?? "요청 파라미터가 올바르지 않습니다.",
    );
  }

  const requestUrl = "nextUrl" in request && request.nextUrl
    ? request.nextUrl
    : new URL(request.url);
  const rawSuggestionType = requestUrl.searchParams.get("suggestionType");
  const parsedSuggestionType = rawSuggestionType
    ? suggestionTypeSchema.safeParse(rawSuggestionType)
    : { success: true as const, data: undefined };

  if (!parsedSuggestionType.success) {
    return createValidationErrorResponse(
      parsedSuggestionType.error.issues[0]?.message ?? "제안 타입이 올바르지 않습니다.",
    );
  }

  const inputParseResult = listPendingSuggestionsInputSchema.safeParse({
    workId: parsedParams.data.workId,
    suggestionType: parsedSuggestionType.data,
  });
  if (!inputParseResult.success) {
    return createValidationErrorResponse(
      inputParseResult.error.issues[0]?.message ?? "요청 파라미터가 올바르지 않습니다.",
    );
  }

  const result = await listPendingSuggestionsAction(inputParseResult.data);
  if (!result.success) {
    return createTypedErrorResponse(mapServiceErrorToStatus(result.error.code), result.error);
  }

  return Response.json(
    {
      data: {
        suggestions: result.data.suggestions,
      },
    },
    { status: 200 },
  );
}
