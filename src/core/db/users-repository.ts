import { z } from "zod";
import type { UserPlan } from "@/core/types/work";
import { userPlanSchema } from "@/core/types/work";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

const userPlanRecordSchema = z.object({
  plan: userPlanSchema,
});

/**
 * Represents data-layer operations for users.
 */
export interface UsersRepository {
  getUserPlanById: (
    supabaseClient: ServerSupabaseClient,
    userId: string,
  ) => Promise<UserPlan | null>;
}

/**
 * Provides repository methods for user plan lookups.
 */
export const usersRepository: UsersRepository = {
  async getUserPlanById(supabaseClient, userId) {
    const { data, error } = await supabaseClient
      .from("users")
      .select("plan")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "USERS_PLAN_QUERY_FAILED",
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
        "USERS_PLAN_PARSE_FAILED",
        "사용자 요금제 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.plan;
  },
};
