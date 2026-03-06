import { z } from "zod";

export const correctionTypeSchema = z.enum([
  "spelling",
  "spacing",
  "homophone",
  "redundant",
  "style",
]);

export const correctionSeveritySchema = z.enum(["error", "suggestion", "style"]);

export const correctionLocationSchema = z
  .object({
    paragraphIndex: z.number().int().nonnegative(),
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().nonnegative(),
  })
  .refine((value) => value.endOffset >= value.startOffset, {
    message: "교정 종료 오프셋은 시작 오프셋보다 작을 수 없습니다.",
    path: ["endOffset"],
  });

export const correctionSchema = z.object({
  id: z.string().min(1),
  type: correctionTypeSchema,
  severity: correctionSeveritySchema,
  location: correctionLocationSchema,
  original: z.string(),
  suggestion: z.string(),
  reason: z.string(),
  canAutoFix: z.boolean(),
});

export const skippedReasonSchema = z.enum([
  "intentional_exclamation",
  "onomatopoeia",
  "mimetic_word",
  "ellipsis_fragment",
  "intentional_short_sentence",
  "dialogue_style",
  "sound_effect",
]);

export const skippedItemSchema = z.object({
  text: z.string(),
  reason: skippedReasonSchema,
  paragraphIndex: z.number().int().nonnegative(),
});

export const proofreadStatsSchema = z.object({
  totalErrors: z.number().int().nonnegative(),
  totalSuggestions: z.number().int().nonnegative(),
  totalSkipped: z.number().int().nonnegative(),
});

export const proofreadResultSchema = z
  .object({
    corrections: z.array(correctionSchema),
    skipped: z.array(skippedItemSchema),
    stats: proofreadStatsSchema,
  })
  .superRefine((value, ctx) => {
    const seenCorrectionIds = new Set<string>();
    for (const [index, correction] of value.corrections.entries()) {
      if (seenCorrectionIds.has(correction.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "교정 ID는 중복될 수 없습니다.",
          path: ["corrections", index, "id"],
        });
      }
      seenCorrectionIds.add(correction.id);
    }

    const sortedCorrections = [...value.corrections].sort((left, right) => {
      if (left.location.paragraphIndex !== right.location.paragraphIndex) {
        return left.location.paragraphIndex - right.location.paragraphIndex;
      }
      if (left.location.startOffset !== right.location.startOffset) {
        return left.location.startOffset - right.location.startOffset;
      }
      return left.location.endOffset - right.location.endOffset;
    });

    for (let index = 1; index < sortedCorrections.length; index += 1) {
      const previousCorrection = sortedCorrections[index - 1]!;
      const currentCorrection = sortedCorrections[index]!;
      if (
        previousCorrection.location.paragraphIndex === currentCorrection.location.paragraphIndex &&
        currentCorrection.location.startOffset < previousCorrection.location.endOffset
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "같은 문단의 교정 범위는 서로 겹칠 수 없습니다.",
          path: ["corrections"],
        });
        break;
      }
    }

    const totalErrors = value.corrections.filter(
      (correction) => correction.severity === "error",
    ).length;
    const totalSuggestions = value.corrections.length - totalErrors;

    if (value.stats.totalErrors !== totalErrors) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "통계의 오류 개수가 교정 결과와 일치하지 않습니다.",
        path: ["stats", "totalErrors"],
      });
    }

    if (value.stats.totalSuggestions !== totalSuggestions) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "통계의 제안 개수가 교정 결과와 일치하지 않습니다.",
        path: ["stats", "totalSuggestions"],
      });
    }

    if (value.stats.totalSkipped !== value.skipped.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "통계의 건너뜀 개수가 실제 결과와 일치하지 않습니다.",
        path: ["stats", "totalSkipped"],
      });
    }
  });

export type CorrectionType = z.infer<typeof correctionTypeSchema>;
export type CorrectionSeverity = z.infer<typeof correctionSeveritySchema>;
export type CorrectionLocation = z.infer<typeof correctionLocationSchema>;
export type Correction = z.infer<typeof correctionSchema>;
export type SkippedReason = z.infer<typeof skippedReasonSchema>;
export type SkippedItem = z.infer<typeof skippedItemSchema>;
export type ProofreadStats = z.infer<typeof proofreadStatsSchema>;
export type ProofreadResult = z.infer<typeof proofreadResultSchema>;
