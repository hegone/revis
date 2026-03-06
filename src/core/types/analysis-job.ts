import { z } from "zod";

export const analysisJobStatusSchema = z.enum([
  "pending",
  "running",
  "completed",
  "failed",
  "cancelled",
]);

export const analysisTypeSchema = z.enum([
  "extract_settings",
  "full_contradiction_scan",
  "proofread",
  "inline_check",
  "batch_import_parse",
  "foreshadow_check",
]);

export const tokenUsageSchema = z.object({
  prompt_tokens: z.number().int().nonnegative(),
  completion_tokens: z.number().int().nonnegative(),
  cached_tokens: z.number().int().nonnegative().optional(),
});

export const analysisJobErrorSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  details: z.record(z.string(), z.unknown()).optional(),
});

export const analysisJobRecordSchema = z.object({
  id: z.string().uuid(),
  work_id: z.string().uuid(),
  user_id: z.string().uuid(),
  episode_id: z.string().uuid().nullable(),
  type: analysisTypeSchema,
  status: analysisJobStatusSchema,
  input_params: z.unknown().nullable(),
  input_hash: z.string().nullable(),
  result: z.unknown().nullable(),
  model: z.string().nullable(),
  token_usage: tokenUsageSchema.nullable(),
  error: analysisJobErrorSchema.nullable(),
  retry_count: z.number().int().nonnegative(),
  max_retries: z.number().int().nonnegative(),
  created_at: z.string(),
  started_at: z.string().nullable(),
  finished_at: z.string().nullable(),
  estimated_cost_krw: z.number().nullable(),
});

export interface AnalysisJob {
  id: string;
  workId: string;
  userId: string;
  episodeId: string | null;
  type: AnalysisType;
  status: AnalysisJobStatus;
  inputParams: unknown | null;
  inputHash: string | null;
  result: unknown | null;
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

export type AnalysisJobStatus = z.infer<typeof analysisJobStatusSchema>;
export type AnalysisType = z.infer<typeof analysisTypeSchema>;
export type AnalysisJobTokenUsage = z.infer<typeof tokenUsageSchema>;
export type AnalysisJobError = z.infer<typeof analysisJobErrorSchema>;
