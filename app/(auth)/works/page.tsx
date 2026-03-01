import { requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { listWorksForUser } from "@/features/works/services/works-service";
import { worksRepository } from "@/features/works/data/works-repository";
import { episodesRepository } from "@/features/works/data/episodes-repository";
import { WorksPageContent } from "@/features/works/ui/components/works-page-content";

export const metadata = {
  title: "내 작품 — Revis",
};

export default async function WorksPage() {
  const [user, supabaseClient] = await Promise.all([
    requireAuth(),
    createServerSupabaseClient(),
  ]);

  const [worksResult, userPlan] = await Promise.all([
    listWorksForUser({ includeArchived: false }, { supabaseClient, user }),
    worksRepository.getUserPlanById(supabaseClient, user.id),
  ]);

  if (!worksResult.success) {
    throw new Error("작품 목록을 불러오지 못했습니다.");
  }

  const workIds = worksResult.data.works.map((w) => w.id);
  const episodeStats = await episodesRepository.getEpisodeStatsByWorkIds(
    supabaseClient,
    workIds,
  );

  const statsMap = new Map(episodeStats.map((s) => [s.workId, s]));

  return (
    <WorksPageContent
      works={worksResult.data.works}
      userPlan={userPlan ?? "free"}
      episodeStatsMap={Object.fromEntries(statsMap)}
    />
  );
}
