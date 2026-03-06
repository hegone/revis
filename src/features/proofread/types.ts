import { z } from "zod";

export const MAX_PROOFREAD_CONTENT_TEXT_LENGTH = 50_000;
export const PROOFREAD_PERFORMANCE_WARNING_TEXT_LENGTH = 30_000;
export const MAX_PROOFREAD_CHUNK_TEXT_LENGTH = 25_000;

export const proofreadRequestWarningSchema = z.object({
  code: z.enum(["LARGE_EPISODE_PERFORMANCE_WARNING"]),
  message: z.string().min(1),
});

export const requestProofreadInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  episodeId: z.string().uuid("회차 ID 형식이 올바르지 않습니다."),
});

export const getProofreadJobInputSchema = z.object({
  jobId: z.string().uuid("교정 작업 ID 형식이 올바르지 않습니다."),
});

export const applyCorrectionInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  episodeId: z.string().uuid("회차 ID 형식이 올바르지 않습니다."),
  jobId: z.string().uuid("교정 작업 ID 형식이 올바르지 않습니다."),
  correctionId: z.string().min(1, "교정 ID를 입력해주세요."),
  suggestion: z.string().optional(),
});

export const applyAllCorrectionsInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  episodeId: z.string().uuid("회차 ID 형식이 올바르지 않습니다."),
  jobId: z.string().uuid("교정 작업 ID 형식이 올바르지 않습니다."),
});

export type RequestProofreadInput = z.infer<typeof requestProofreadInputSchema>;
export type GetProofreadJobInput = z.infer<typeof getProofreadJobInputSchema>;
export type ApplyCorrectionInput = z.infer<typeof applyCorrectionInputSchema>;
export type ApplyAllCorrectionsInput = z.infer<typeof applyAllCorrectionsInputSchema>;
export type ProofreadRequestWarning = z.infer<typeof proofreadRequestWarningSchema>;
