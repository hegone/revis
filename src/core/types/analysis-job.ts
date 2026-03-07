import { z } from "zod";

export const ANALYSIS_JOB_ACTIVE_LIMIT = 2;
export const ANALYSIS_JOB_DEFAULT_MAX_RETRIES = 2;
export const ANALYSIS_JOB_TIMEOUT_SECONDS = 120;
export const ANALYSIS_WORKER_DEFAULT_BATCH_SIZE = 5;
export const ANALYSIS_WORKER_MAX_BATCH_SIZE = 5;

const recordOfUnknownSchema = z.record(z.string(), z.unknown());

/**
 * Represents the supported asynchronous analysis job types.
 */
export const analysisJobTypeSchema = z.enum([
  "extract_settings",
  "full_contradiction_scan",
  "proofread",
  "inline_check",
  "batch_import_parse",
  "foreshadow_check",
]);

/**
 * Represents the allowed lifecycle states for an analysis job.
 */
export const analysisJobStatusSchema = z.enum([
  "pending",
  "running",
  "completed",
  "failed",
  "cancelled",
]);

/**
 * Distinguishes failures that should be retried from permanent failures.
 */
export const analysisJobFailureCategorySchema = z.enum([
  "transient",
  "permanent",
]);

/**
 * Represents token accounting returned by AI jobs.
 */
export const analysisJobTokenUsageSchema = z.object({
  promptTokens: z.number().int().nonnegative().optional(),
  completionTokens: z.number().int().nonnegative().optional(),
  cachedTokens: z.number().int().nonnegative().optional(),
  totalTokens: z.number().int().nonnegative().optional(),
});

/**
 * Represents a sanitized error payload stored on an analysis job.
 */
export const analysisJobErrorSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  category: analysisJobFailureCategorySchema,
  retryable: z.boolean(),
  details: recordOfUnknownSchema.optional(),
});

/**
 * Represents the summarized result payload returned to polling clients.
 */
export const analysisJobResultSummarySchema = recordOfUnknownSchema;

/**
 * Parses a raw `analysis_jobs` row.
 */
export const analysisJobRecordSchema = z.object({
  id: z.string().uuid(),
  work_id: z.string().uuid(),
  user_id: z.string().uuid(),
  episode_id: z.string().uuid().nullable(),
  type: analysisJobTypeSchema,
  status: analysisJobStatusSchema,
  input_params: analysisJobResultSummarySchema.nullable(),
  input_hash: z.string().nullable(),
  result: analysisJobResultSummarySchema.nullable(),
  model: z.string().nullable(),
  token_usage: analysisJobTokenUsageSchema.nullable(),
  error: analysisJobErrorSchema.nullable(),
  retry_count: z.number().int().nonnegative(),
  max_retries: z.number().int().nonnegative(),
  created_at: z.string(),
  started_at: z.string().nullable(),
  finished_at: z.string().nullable(),
  estimated_cost_krw: z.number().nullable(),
});

/**
 * Parses `extract_settings`-specific optional job params.
 */
export const extractSettingsJobParamsSchema = z.object({
  forceRefresh: z.boolean().optional(),
});

/**
 * Parses the public create-job request payload.
 */
export const enqueueAnalysisJobInputSchema = z
  .object({
    workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
    type: analysisJobTypeSchema,
    episodeId: z.string().uuid("회차 ID 형식이 올바르지 않습니다.").optional(),
    params: analysisJobResultSummarySchema.optional(),
    inputHash: z.string().trim().min(1).max(200).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type === "extract_settings" && !value.episodeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["episodeId"],
        message: "extract_settings 작업에는 회차 ID가 필요합니다.",
      });
    }

    if (value.type !== "extract_settings") {
      return;
    }

    const paramsResult = extractSettingsJobParamsSchema.safeParse(
      value.params ?? {},
    );
    if (paramsResult.success) {
      return;
    }

    const forceRefreshIssue = paramsResult.error.issues.find(
      (issue) => issue.path[0] === "forceRefresh",
    );

    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["params", "forceRefresh"],
      message:
        forceRefreshIssue !== undefined
          ? "forceRefresh는 불리언이어야 합니다."
          : "extract_settings 작업 params 형식이 올바르지 않습니다.",
    });
  });

/**
 * Parses a job-id lookup payload.
 */
export const getAnalysisJobInputSchema = z.object({
  jobId: z.string().uuid("잡 ID 형식이 올바르지 않습니다."),
});

/**
 * Parses internal worker trigger requests.
 */
export const analysisWorkerRequestSchema = z.object({
  batchSize: z
    .number()
    .int("배치 크기는 정수여야 합니다.")
    .positive("배치 크기는 1 이상이어야 합니다.")
    .max(
      ANALYSIS_WORKER_MAX_BATCH_SIZE,
      `배치 크기는 ${ANALYSIS_WORKER_MAX_BATCH_SIZE} 이하여야 합니다.`,
    )
    .default(ANALYSIS_WORKER_DEFAULT_BATCH_SIZE),
});

/**
 * Parses a successful worker completion payload.
 */
export const completeAnalysisJobUpdateSchema = z.object({
  resultSummary: analysisJobResultSummarySchema.nullable(),
  tokenUsage: analysisJobTokenUsageSchema.optional(),
  model: z.string().trim().min(1).max(120).optional(),
  estimatedCostKrw: z.number().nonnegative().optional(),
});

/**
 * Parses a worker failure payload.
 */
export const failAnalysisJobUpdateSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  category: analysisJobFailureCategorySchema,
  retryable: z.boolean(),
  details: recordOfUnknownSchema.optional(),
});

/**
 * Normalizes the resolved worker input for `extract_settings`.
 */
export const extractSettingsJobInputSchema = z.object({
  workId: z.string().uuid(),
  episodeId: z.string().uuid(),
  forceRefresh: z.boolean().default(false),
});

/**
 * Parses the summarized `extract_settings` job result stored on `analysis_jobs.result`.
 */
export const extractSettingsJobResultSummarySchema = z.object({
  suggestionCount: z.number().int().nonnegative(),
  newEntryCount: z.number().int().nonnegative(),
  updateEntryCount: z.number().int().nonnegative(),
  skippedCount: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative(),
});

export type AnalysisJobType = z.infer<typeof analysisJobTypeSchema>;
export type AnalysisJobStatus = z.infer<typeof analysisJobStatusSchema>;
export type AnalysisJobFailureCategory = z.infer<
  typeof analysisJobFailureCategorySchema
>;
export type AnalysisJobTokenUsage = z.infer<typeof analysisJobTokenUsageSchema>;
export type AnalysisJobError = z.infer<typeof analysisJobErrorSchema>;
export type AnalysisJobResultSummary = z.infer<
  typeof analysisJobResultSummarySchema
>;
export type EnqueueAnalysisJobInput = z.infer<
  typeof enqueueAnalysisJobInputSchema
>;
export type AnalysisWorkerRequest = z.infer<typeof analysisWorkerRequestSchema>;
export type CompleteAnalysisJobUpdate = z.infer<
  typeof completeAnalysisJobUpdateSchema
>;
export type FailAnalysisJobUpdate = z.infer<typeof failAnalysisJobUpdateSchema>;
export type ExtractSettingsJobParams = z.infer<
  typeof extractSettingsJobParamsSchema
>;
export type ExtractSettingsJobInput = z.infer<
  typeof extractSettingsJobInputSchema
>;
export type ExtractSettingsJobResultSummary = z.infer<
  typeof extractSettingsJobResultSummarySchema
>;

/**
 * Represents the camel-cased analysis job model used by services and routes.
 */
export interface AnalysisJob {
  id: string;
  workId: string;
  userId: string;
  episodeId: string | null;
  type: AnalysisJobType;
  status: AnalysisJobStatus;
  inputParams: AnalysisJobResultSummary | null;
  inputHash: string | null;
  resultSummary: AnalysisJobResultSummary | null;
  model: string | null;
  tokenUsage: AnalysisJobTokenUsage | null;
  error: AnalysisJobError | null;
  retryCount: number;
  maxRetries: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  estimatedCostKrw: number | null;
}

/**
 * Maps a parsed table row to the shared domain model.
 */
export function mapAnalysisJobRecord(
  record: z.infer<typeof analysisJobRecordSchema>,
): AnalysisJob {
  return {
    id: record.id,
    workId: record.work_id,
    userId: record.user_id,
    episodeId: record.episode_id,
    type: record.type,
    status: record.status,
    inputParams: record.input_params,
    inputHash: record.input_hash,
    resultSummary: record.result,
    model: record.model,
    tokenUsage: record.token_usage,
    error: record.error,
    retryCount: record.retry_count,
    maxRetries: record.max_retries,
    createdAt: record.created_at,
    startedAt: record.started_at,
    finishedAt: record.finished_at,
    estimatedCostKrw: record.estimated_cost_krw,
  };
}

/**
 * Parses one `extract_settings` job into a fully qualified worker input.
 */
export function parseExtractSettingsJobInput(job: Pick<AnalysisJob, "workId" | "episodeId" | "inputParams">) {
  const paramsResult = extractSettingsJobParamsSchema.safeParse(job.inputParams ?? {});
  if (!paramsResult.success || !job.episodeId) {
    return {
      success: false as const,
    };
  }

  const parsedInput = extractSettingsJobInputSchema.safeParse({
    workId: job.workId,
    episodeId: job.episodeId,
    forceRefresh: paramsResult.data.forceRefresh ?? false,
  });

  if (!parsedInput.success) {
    return {
      success: false as const,
    };
  }

  return {
    success: true as const,
    data: parsedInput.data,
  };
}
