import type { Metadata } from "next";
import { requireAuthWithClient } from "@/core/auth/auth-session";
import { userPlanSchema } from "@/core/types/work";
import type { UserPlan } from "@/core/types/work";
import {
  listWorksForUser,
  getUserPlanForUser,
  getEpisodeStatsForWorks,
  getEpisodeStatusBreakdownForWorks,
} from "@/features/works/services/works-service";
import { WorksPageContent } from "@/features/works/ui/components/works-page-content";

export const metadata: Metadata = {
  title: "내 작품 — Revis",
};

export default async function WorksPage() {
  const { user, supabaseClient } = await requireAuthWithClient({
    trustProxyHeaders: true,
  });
  const serviceContext = { supabaseClient, user };

  const [worksResult, planResult] = await Promise.all([
    listWorksForUser({ includeArchived: false }, serviceContext),
    getUserPlanForUser(serviceContext),
  ]);

  if (!worksResult.success) {
    throw new Error("작품 목록을 불러오지 못했습니다.");
  }

  const rawPlan = planResult.success ? planResult.data.plan : null;
  const parsedPlan = userPlanSchema.safeParse(rawPlan);
  const userPlan: UserPlan = parsedPlan.success ? parsedPlan.data : "free";

  const workIds = worksResult.data.works.map((w) => w.id);

  const [statsResult, breakdownResult] = await Promise.all([
    getEpisodeStatsForWorks(workIds, serviceContext),
    getEpisodeStatusBreakdownForWorks(workIds, serviceContext),
  ]);

  const statsMap = statsResult.success
    ? new Map(statsResult.data.stats.map((s) => [s.workId, s]))
    : new Map();

  const breakdownMap = breakdownResult.success
    ? breakdownResult.data.breakdowns
    : new Map();

  return (
    <WorksPageContent
      works={worksResult.data.works}
      userPlan={userPlan ?? "free"}
      episodeStatsMap={Object.fromEntries(statsMap)}
      statusBreakdownMap={Object.fromEntries(breakdownMap)}
    />
  );
}
