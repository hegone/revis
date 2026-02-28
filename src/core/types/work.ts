import { z } from "zod";

/**
 * Defines the supported plan types for plan-limit checks.
 */
export const userPlanSchema = z.enum(["free", "pro", "master"]);

/**
 * Represents the allowed publication platforms for MVP.
 */
export const workPlatformSchema = z.enum([
  "kakaopage",
  "munpia",
  "novelpia",
  "series",
  "ridi",
]);

/**
 * Validates a comma-separated string where each token must be a known platform.
 * Empty string is allowed (used to clear the platform field).
 */
const commaSeparatedPlatformsSchema = z
  .string()
  .trim()
  .refine(
    (val) => {
      if (val === "") return true;
      return val
        .split(",")
        .every((token) => workPlatformSchema.safeParse(token.trim()).success);
    },
    { message: "유효하지 않은 플랫폼이 포함되어 있습니다." },
  );

/**
 * Represents the allowed work lifecycle states.
 */
export const workStatusSchema = z.enum([
  "active",
  "completed",
  "hiatus",
  "archived",
]);

/**
 * Parses a raw `works` table record.
 */
export const workRecordSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  title: z.string().min(1),
  genre: z.string().nullable(),
  platform: z.string().nullable(),
  status: workStatusSchema,
  settings: z.record(z.string(), z.unknown()),
  created_at: z.string(),
  updated_at: z.string(),
});

/**
 * Parses create-work action input payloads.
 */
export const createWorkInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "작품 제목을 입력해주세요.")
    .max(100, "작품 제목은 100자 이내여야 합니다."),
  genre: z
    .string()
    .trim()
    .min(1, "장르를 하나 이상 선택해주세요.")
    .max(200, "장르 정보가 너무 깁니다."),
  platform: commaSeparatedPlatformsSchema.optional(),
});

/**
 * Parses update-work action input payloads.
 */
export const updateWorkInputSchema = z
  .object({
    workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
    title: z
      .string()
      .trim()
      .min(1, "작품 제목을 입력해주세요.")
      .max(100, "작품 제목은 100자 이내여야 합니다.")
      .optional(),
    genre: z
      .string()
      .trim()
      .min(1, "장르를 하나 이상 선택해주세요.")
      .max(200, "장르 정보가 너무 깁니다.")
      .optional(),
    platform: commaSeparatedPlatformsSchema.optional(),
    status: workStatusSchema.optional(),
  })
  .refine(
    (value) =>
      value.title !== undefined ||
      value.genre !== undefined ||
      value.platform !== undefined ||
      value.status !== undefined,
    {
      message: "수정할 항목을 하나 이상 전달해주세요.",
      path: ["workId"],
    },
  );

/**
 * Parses list-works action input payloads.
 */
export const listWorksInputSchema = z.object({
  includeArchived: z.boolean().optional(),
});

/**
 * Parses get-work action input payloads.
 */
export const getWorkInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
  includeArchived: z.boolean().optional(),
});

/**
 * Parses archive-work action input payloads.
 */
export const archiveWorkInputSchema = z.object({
  workId: z.string().uuid("작품 ID 형식이 올바르지 않습니다."),
});

/**
 * Represents a user plan value.
 */
export type UserPlan = z.infer<typeof userPlanSchema>;

/**
 * Represents a work platform value.
 */
export type WorkPlatform = z.infer<typeof workPlatformSchema>;

/**
 * Represents a work status value.
 */
export type WorkStatus = z.infer<typeof workStatusSchema>;

/**
 * Represents a domain work model.
 */
export interface Work {
  id: string;
  userId: string;
  title: string;
  genre: string | null;
  platform: string | null;
  status: WorkStatus;
  settings: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

/**
 * Represents parsed create-work payload.
 */
export type CreateWorkInput = z.infer<typeof createWorkInputSchema>;

/**
 * Represents parsed update-work payload.
 */
export type UpdateWorkInput = z.infer<typeof updateWorkInputSchema>;
