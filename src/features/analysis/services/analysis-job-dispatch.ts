import type {
  AnalysisJob,
  AnalysisJobType,
  CompleteAnalysisJobUpdate,
  FailAnalysisJobUpdate,
} from "@/core/types/analysis-job";

export type AnalysisJobDispatchResult =
  | {
      success: true;
      completion: CompleteAnalysisJobUpdate;
    }
  | {
      success: false;
      failure: FailAnalysisJobUpdate;
    };

export type AnalysisJobRunner = (
  job: AnalysisJob,
) => Promise<AnalysisJobDispatchResult>;

export type AnalysisJobRunnerRegistry = Partial<
  Record<AnalysisJob["type"], AnalysisJobRunner>
>;

export const defaultAnalysisJobRunners: AnalysisJobRunnerRegistry = {};

/**
 * Reports whether a job type currently has a registered runner.
 */
export function hasAnalysisJobRunner(
  jobType: AnalysisJobType,
  handlers: AnalysisJobRunnerRegistry = defaultAnalysisJobRunners,
): boolean {
  return typeof handlers[jobType] === "function";
}

/**
 * Dispatches a reserved job to the registered runner for its type.
 */
export async function dispatchAnalysisJob(
  job: AnalysisJob,
  handlers: AnalysisJobRunnerRegistry = defaultAnalysisJobRunners,
): Promise<AnalysisJobDispatchResult> {
  const runner = handlers[job.type];
  if (!runner) {
    return {
      success: false,
      failure: {
        code: "UNSUPPORTED_ANALYSIS_JOB_TYPE",
        message: `아직 처리기를 등록하지 않은 analysis job type입니다: ${job.type}`,
        category: "permanent",
        retryable: false,
        details: {
          type: job.type,
        },
      },
    };
  }

  return runner(job);
}
