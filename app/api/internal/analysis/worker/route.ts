import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getAnalysisWorkerEnvironment } from "@/core/config/env";
import { createServiceRoleSupabaseClient } from "@/core/db/supabase/service-role";
import { analysisWorkerRequestSchema } from "@/core/types/analysis-job";
import { logger } from "@/core/utils/logger";
import {
  createTypedErrorResponse,
  mapServiceErrorToStatus,
} from "@/core/utils/api-route-helpers";
import { generateEmbedding } from "@/core/ai/embedding-client";
import { classifyExtractSettingsCandidateWithLlm } from "@/core/ai/extract-settings-client";
import { runAnalysisWorkerBatch } from "@/features/analysis/services/analysis-job-service";
import { createAnalysisJobHandlers } from "@/features/analysis/services/analysis-job-handlers";
import { codexEmbeddingsRepository } from "@/features/codex/data/codex-embeddings-repository";
import { codexRepository } from "@/features/codex/data/codex-repository";
import { codexSuggestionsRepository } from "@/features/codex/data/codex-suggestions-repository";
import { extractSettingsSuggestionsFromEpisode } from "@/features/codex/services/codex-extraction-service";
import { normalizeExtractSettingsCandidateName } from "@/features/codex/services/codex-extraction-rules";
import { episodesRepository } from "@/features/works/data/episodes-repository";

const ANALYSIS_WORKER_SECRET_HEADER = "x-revis-analysis-worker-secret";

async function parseRequestBody(
  request: NextRequest,
): Promise<
  | {
      success: true;
      body: unknown;
    }
  | {
      success: false;
    }
> {
  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch (error: unknown) {
    logger.warn("analysis_worker_route.post.body_read_failed", undefined, error);
    return {
      success: false,
    };
  }

  if (rawBody.trim().length === 0) {
    return {
      success: true,
      body: {},
    };
  }

  try {
    return {
      success: true,
      body: JSON.parse(rawBody) as unknown,
    };
  } catch (error: unknown) {
    logger.warn("analysis_worker_route.post.invalid_json", undefined, error);
    return {
      success: false,
    };
  }
}

export async function POST(request: NextRequest) {
  const requestSecret = request.headers.get(ANALYSIS_WORKER_SECRET_HEADER);

  let configuredSecret: string;
  try {
    configuredSecret = getAnalysisWorkerEnvironment().ANALYSIS_WORKER_SHARED_SECRET;
  } catch (error: unknown) {
    logger.error("analysis_worker_route.post.env_invalid", undefined, error);
    return createTypedErrorResponse(500, {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    });
  }

  if (!requestSecret || requestSecret !== configuredSecret) {
    return createTypedErrorResponse(401, {
      code: "UNAUTHORIZED",
      message: "내부 워커 인증에 실패했습니다.",
    });
  }

  const parsedRequestBody = await parseRequestBody(request);
  if (!parsedRequestBody.success) {
    return createTypedErrorResponse(400, {
      code: "VALIDATION_ERROR",
      message: "요청 본문이 올바르지 않습니다.",
    });
  }

  const parsedBody = analysisWorkerRequestSchema.safeParse(parsedRequestBody.body);
  if (!parsedBody.success) {
    return createTypedErrorResponse(400, {
      code: "VALIDATION_ERROR",
      message:
        parsedBody.error.issues[0]?.message ?? "요청 본문이 올바르지 않습니다.",
    });
  }

  try {
    const supabaseClient = createServiceRoleSupabaseClient();
    const handlers = createAnalysisJobHandlers({
      extractSettingsContext: {
        supabaseClient,
        readEpisode: async (client, input) => {
          const episode = await episodesRepository.getEpisodeByIdForWork(
            client,
            input,
          );

          if (!episode) {
            return null;
          }

          return {
            id: episode.id,
            workId: episode.workId,
            episodeNumber: episode.episodeNumber,
            contentText: episode.contentText ?? "",
          };
        },
        extractSuggestions: (input) =>
          extractSettingsSuggestionsFromEpisode(input, {
            lookupCandidate: async ({
              workId,
              candidateName,
            }) => {
              const exactCandidates =
                await codexRepository.searchCodexEntriesByKeyword(
                  supabaseClient,
                  workId,
                  candidateName,
                  { status: "confirmed" },
                );

              const exactMatches = exactCandidates.filter(
                (entry) =>
                  normalizeExtractSettingsCandidateName(entry.name) ===
                  normalizeExtractSettingsCandidateName(candidateName),
              );

              if (exactMatches.length > 0) {
                return {
                  exactMatches,
                  hybridMatches: [],
                };
              }

              const queryEmbedding = await generateEmbedding(candidateName, {
                jobId: input.jobId,
                type: "extract_settings",
              });
              const hybridMatches =
                await codexEmbeddingsRepository.hybridSearchForWork(
                  supabaseClient,
                  workId,
                  queryEmbedding,
                  candidateName,
                  { status: "confirmed", limit: 5, threshold: 0.3 },
                );

              return {
                exactMatches: [],
                hybridMatches,
              };
            },
            assistCandidate: classifyExtractSettingsCandidateWithLlm,
          }),
        suggestionsRepository: codexSuggestionsRepository,
      },
    });
    const result = await runAnalysisWorkerBatch(parsedBody.data, {
      supabaseClient,
      handlers,
    });

    if (!result.success) {
      return createTypedErrorResponse(
        mapServiceErrorToStatus(result.error.code),
        result.error,
      );
    }

    return NextResponse.json(
      {
        data: result.data,
      },
      { status: 200 },
    );
  } catch (error: unknown) {
    logger.error("analysis_worker_route.post.unexpected_error", undefined, error);
    return createTypedErrorResponse(500, {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    });
  }
}
