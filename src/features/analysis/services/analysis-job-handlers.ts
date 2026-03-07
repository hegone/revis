import type { AnalysisJobDispatchResult, AnalysisJobRunnerRegistry } from "@/features/analysis/services/analysis-job-dispatch";
import { runExtractSettingsJob } from "@/features/analysis/services/extract-settings-job-runner";

async function supportedButUnwiredRunner(): Promise<AnalysisJobDispatchResult> {
  return {
    success: false,
    failure: {
      code: "ANALYSIS_JOB_HANDLER_NOT_WIRED",
      message: "분석 작업 처리기가 실행 경로에 연결되지 않았습니다.",
      category: "permanent",
      retryable: false,
    },
  };
}

export const supportedAnalysisJobHandlers: AnalysisJobRunnerRegistry = {
  extract_settings: supportedButUnwiredRunner,
};

/**
 * Creates route-scoped runner handlers with concrete dependencies.
 */
export function createAnalysisJobHandlers(input: {
  extractSettingsContext?: Parameters<typeof runExtractSettingsJob>[1];
}): AnalysisJobRunnerRegistry {
  const extractSettingsContext = input.extractSettingsContext;

  return {
    ...supportedAnalysisJobHandlers,
    ...(extractSettingsContext
      ? {
          extract_settings: (job) =>
            runExtractSettingsJob(job, extractSettingsContext),
        }
      : {}),
  };
}
