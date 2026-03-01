import { z } from "zod";

export const MAX_EPISODE_CONTENT_TEXT_LENGTH = 100_000;
export const MAX_EPISODE_CONTENT_JSON_SIZE = 5_000_000;

/**
 * Represents the allowed episode statuses.
 */
export const episodeStatusSchema = z.enum([
  "draft",
  "reviewing",
  "proofread",
  "ready",
  "published",
]);

/**
 * Represents the allowed episode types.
 */
export const episodeTypeSchema = z.enum(["main", "prologue"]);

/**
 * Parses a raw `episodes` table record.
 */
export const episodeRecordSchema = z.object({
  id: z.string().uuid(),
  work_id: z.string().uuid(),
  episode_number: z.number().int().nonnegative(),
  episode_type: episodeTypeSchema,
  title: z.string().nullable(),
  content_json: z.unknown().nullable(),
  content_text: z.string().nullable(),
  char_count: z.number().int().nonnegative(),
  char_count_with_spaces: z.number().int().nonnegative(),
  status: episodeStatusSchema,
  writing_time_seconds: z.number().int().nonnegative(),
  version: z.number().int().positive(),
  last_snapshot_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

/**
 * Parses a lightweight `episodes` table record without content payloads.
 */
export const episodeSummaryRecordSchema = episodeRecordSchema.omit({
  content_json: true,
  content_text: true,
});

/**
 * Parses create-episode action input payloads.
 */
export const createEpisodeInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  episodeNumber: z
    .number({ message: "회차 번호는 숫자여야 합니다." })
    .int("회차 번호는 정수여야 합니다.")
    .nonnegative("회차 번호는 0 이상의 값이어야 합니다."),
  episodeType: episodeTypeSchema.default("main"),
  title: z
    .string()
    .trim()
    .max(120, "회차 제목은 120자 이내여야 합니다.")
    .optional(),
});

/**
 * Parses update-episode action input payloads.
 */
export const updateEpisodeInputSchema = z
  .object({
    workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
    episodeId: z.string().uuid("회차 ID 형식이 올바르지 않습니다."),
    episodeNumber: z
      .number()
      .int("회차 번호는 정수여야 합니다.")
      .nonnegative("회차 번호는 0 이상의 값이어야 합니다.")
      .optional(),
    episodeType: episodeTypeSchema.optional(),
    title: z
      .string()
      .trim()
      .max(120, "회차 제목은 120자 이내여야 합니다.")
      .optional(),
    contentJson: z
      .unknown()
      .refine(
        (value) => {
          try {
            return JSON.stringify(value).length <= MAX_EPISODE_CONTENT_JSON_SIZE;
          } catch {
            return false;
          }
        },
        { message: "에디터 콘텐츠가 허용 크기를 초과합니다." },
      )
      .optional(),
    contentText: z
      .string()
      .max(MAX_EPISODE_CONTENT_TEXT_LENGTH, {
        message: `본문은 ${MAX_EPISODE_CONTENT_TEXT_LENGTH.toLocaleString()}자를 초과할 수 없습니다.`,
      })
      .optional(),
    charCount: z
      .number()
      .int("글자 수는 정수여야 합니다.")
      .nonnegative("글자 수는 0 이상이어야 합니다.")
      .optional(),
    charCountWithSpaces: z
      .number()
      .int("공백 포함 글자 수는 정수여야 합니다.")
      .nonnegative("공백 포함 글자 수는 0 이상이어야 합니다.")
      .optional(),
    writingTimeSeconds: z
      .number()
      .int("집필 시간은 정수여야 합니다.")
      .nonnegative("집필 시간은 0 이상이어야 합니다.")
      .optional(),
  })
  .refine(
    (value) =>
      value.episodeNumber !== undefined ||
      value.episodeType !== undefined ||
      value.title !== undefined ||
      value.contentJson !== undefined ||
      value.contentText !== undefined ||
      value.charCount !== undefined ||
      value.charCountWithSpaces !== undefined ||
      value.writingTimeSeconds !== undefined,
    {
      message: "수정할 항목을 하나 이상 전달해주세요.",
      path: ["episodeId"],
    },
  );

/**
 * Parses list-episodes action input payloads.
 */
export const listEpisodesInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
});

/**
 * Parses get-episode action input payloads.
 */
export const getEpisodeInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  episodeId: z.string().uuid("회차 ID 형식이 올바르지 않습니다."),
});

/**
 * Parses delete-episode action input payloads.
 */
export const deleteEpisodeInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  episodeId: z.string().uuid("회차 ID 형식이 올바르지 않습니다."),
});

/**
 * Parses update-episode-status action input payloads.
 */
export const updateEpisodeStatusInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  episodeId: z.string().uuid("회차 ID 형식이 올바르지 않습니다."),
  status: episodeStatusSchema,
});

/**
 * Parses reorder-episodes action input payloads.
 */
export const reorderEpisodesInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  episodeIds: z
    .array(z.string().uuid("회차 ID 형식이 올바르지 않습니다."))
    .min(1, "회차 ID는 최소 1개 이상 전달해야 합니다.")
    .refine((episodeIds) => new Set(episodeIds).size === episodeIds.length, {
      message: "회차 ID는 중복 없이 전달해야 합니다.",
    }),
});

/**
 * Represents an episode status value.
 */
export type EpisodeStatus = z.infer<typeof episodeStatusSchema>;

/**
 * Represents an episode type value.
 */
export type EpisodeType = z.infer<typeof episodeTypeSchema>;

/**
 * Represents a lightweight episode model for listing views.
 */
export interface EpisodeSummary {
  id: string;
  workId: string;
  episodeNumber: number;
  episodeType: EpisodeType;
  title: string | null;
  charCount: number;
  charCountWithSpaces: number;
  status: EpisodeStatus;
  writingTimeSeconds: number;
  version: number;
  lastSnapshotAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Represents a full domain episode model including content payloads.
 */
export interface Episode extends EpisodeSummary {
  contentJson: unknown | null;
  contentText: string | null;
}

/**
 * Counts of episodes in each status for a single work.
 */
export interface EpisodeStatusBreakdown {
  draft: number;
  reviewing: number;
  proofread: number;
  ready: number;
  published: number;
}

/**
 * Represents parsed create-episode payload.
 */
export type CreateEpisodeInput = z.infer<typeof createEpisodeInputSchema>;

/**
 * Represents parsed update-episode payload.
 */
export type UpdateEpisodeInput = z.infer<typeof updateEpisodeInputSchema>;
