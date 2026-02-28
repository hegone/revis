import { requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { listWorksForUser } from "@/features/works/services/works-service";
import { worksRepository } from "@/features/works/data/works-repository";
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

  const works = worksResult.success ? worksResult.data.works : [];

  return <WorksPageContent works={works} userPlan={userPlan ?? "free"} />;
}
