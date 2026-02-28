import { z } from "zod";
import type { PostgrestError } from "@supabase/supabase-js";
import type { CreateWorkInput, UpdateWorkInput, UserPlan, Work } from "@/core/types/work";
import {
  userPlanSchema,
  workRecordSchema,
} from "@/core/types/work";
import { RepositoryError } from "@/features/works/data/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

const userPlanRecordSchema = z.object({
  plan: userPlanSchema,
});

function mapWorkRecord(record: z.infer<typeof workRecordSchema>): Work {
  return {
    id: record.id,
    userId: record.user_id,
    title: record.title,
    genre: record.genre,
    platform: record.platform,
    status: record.status,
    settings: record.settings,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function createRepositoryError(
  code: string,
  message: string,
  postgrestError: PostgrestError | null,
): RepositoryError {
  return new RepositoryError(code, message, postgrestError?.code, {
    hint: postgrestError?.hint ?? undefined,
    details: postgrestError?.details ?? undefined,
  });
}

/**
 * Represents data-layer operations for works.
 */
export interface WorksRepository {
  getUserPlanById: (
    supabaseClient: ServerSupabaseClient,
    userId: string,
  ) => Promise<UserPlan | null>;
  countNonArchivedWorksForUser: (
    supabaseClient: ServerSupabaseClient,
    userId: string,
  ) => Promise<number>;
  listWorksForUser: (
    supabaseClient: ServerSupabaseClient,
    userId: string,
    includeArchived: boolean,
  ) => Promise<Work[]>;
  getWorkByIdForUser: (
    supabaseClient: ServerSupabaseClient,
    input: { userId: string; workId: string; includeArchived: boolean },
  ) => Promise<Work | null>;
  createWorkForUser: (
    supabaseClient: ServerSupabaseClient,
    input: CreateWorkInput & { userId: string },
  ) => Promise<Work>;
  updateWorkForUser: (
    supabaseClient: ServerSupabaseClient,
    input: UpdateWorkInput & { userId: string },
  ) => Promise<Work | null>;
  archiveWorkForUser: (
    supabaseClient: ServerSupabaseClient,
    input: { userId: string; workId: string },
  ) => Promise<Work | null>;
}

/**
 * Provides repository methods for works CRUD.
 */
export const worksRepository: WorksRepository = {
  async getUserPlanById(supabaseClient, userId) {
    const { data, error } = await supabaseClient
      .from("users")
      .select("plan")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "WORKS_USER_PLAN_QUERY_FAILED",
        "사용자 요금제 정보를 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = userPlanRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "WORKS_USER_PLAN_PARSE_FAILED",
        "사용자 요금제 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.plan;
  },

  async countNonArchivedWorksForUser(supabaseClient, userId) {
    const { count, error } = await supabaseClient
      .from("works")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .neq("status", "archived");

    if (error) {
      throw createRepositoryError(
        "WORKS_COUNT_QUERY_FAILED",
        "작품 개수를 조회하지 못했습니다.",
        error,
      );
    }

    return count ?? 0;
  },

  async listWorksForUser(supabaseClient, userId, includeArchived) {
    let query = supabaseClient
      .from("works")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (!includeArchived) {
      query = query.neq("status", "archived");
    }

    const { data, error } = await query;
    if (error) {
      throw createRepositoryError(
        "WORKS_LIST_QUERY_FAILED",
        "작품 목록을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = workRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "WORKS_LIST_PARSE_FAILED",
        "작품 목록 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapWorkRecord);
  },

  async getWorkByIdForUser(
    supabaseClient,
    { userId, workId, includeArchived },
  ) {
    let query = supabaseClient
      .from("works")
      .select("*")
      .eq("id", workId)
      .eq("user_id", userId);

    if (!includeArchived) {
      query = query.neq("status", "archived");
    }

    const { data, error } = await query.maybeSingle();
    if (error) {
      throw createRepositoryError(
        "WORK_QUERY_FAILED",
        "작품 정보를 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = workRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "WORK_PARSE_FAILED",
        "작품 응답 파싱에 실패했습니다.",
      );
    }

    return mapWorkRecord(parsed.data);
  },

  async createWorkForUser(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .from("works")
      .insert({
        user_id: input.userId,
        title: input.title,
        genre: input.genre,
        platform: input.platform,
      })
      .select("*")
      .single();

    if (error) {
      if (
        error.code === "P0001" &&
        error.message.includes("free_plan_work_limit_exceeded")
      ) {
        throw createRepositoryError(
          "WORK_PLAN_LIMIT_EXCEEDED",
          "무료 플랜은 작품을 1개까지만 생성할 수 있습니다.",
          error,
        );
      }

      throw createRepositoryError(
        "WORK_CREATE_FAILED",
        "작품을 생성하지 못했습니다.",
        error,
      );
    }

    const parsed = workRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "WORK_CREATE_PARSE_FAILED",
        "생성된 작품 응답 파싱에 실패했습니다.",
      );
    }

    return mapWorkRecord(parsed.data);
  },

  async updateWorkForUser(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .from("works")
      .update({
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.genre !== undefined ? { genre: input.genre } : {}),
        ...(input.platform !== undefined ? { platform: input.platform } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      })
      .eq("id", input.workId)
      .eq("user_id", input.userId)
      .neq("status", "archived")
      .select("*")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "WORK_UPDATE_FAILED",
        "작품 정보를 수정하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = workRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "WORK_UPDATE_PARSE_FAILED",
        "수정된 작품 응답 파싱에 실패했습니다.",
      );
    }

    return mapWorkRecord(parsed.data);
  },

  async archiveWorkForUser(supabaseClient, { userId, workId }) {
    const { data, error } = await supabaseClient
      .from("works")
      .update({
        status: "archived",
      })
      .eq("id", workId)
      .eq("user_id", userId)
      .neq("status", "archived")
      .select("*")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "WORK_ARCHIVE_FAILED",
        "작품을 보관 처리하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = workRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "WORK_ARCHIVE_PARSE_FAILED",
        "보관 처리된 작품 응답 파싱에 실패했습니다.",
      );
    }

    return mapWorkRecord(parsed.data);
  },
};
