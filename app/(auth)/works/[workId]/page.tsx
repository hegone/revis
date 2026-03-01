import { notFound } from "next/navigation";
import { requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { getWorkInputSchema } from "@/core/types/work";
import {
  getWorkForUser,
  listEpisodeSummariesForWorkForUser,
} from "@/features/works/services/works-service";
import { EpisodesPageContent } from "@/features/works/ui/components/episodes-page-content";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ workId: string }>;
}) {
  await params;
  return { title: "회차 관리 — Revis" };
}

export default async function WorkDetailPage({
  params,
}: {
  params: Promise<{ workId: string }>;
}) {
  const { workId } = await params;
  const parsedWorkId = getWorkInputSchema.safeParse({ workId });
  if (!parsedWorkId.success) {
    notFound();
  }

  const [user, supabaseClient] = await Promise.all([
    requireAuth(),
    createServerSupabaseClient(),
  ]);

  const context = { supabaseClient, user };

  const [workResult, episodesResult] = await Promise.all([
    getWorkForUser({ workId: parsedWorkId.data.workId, includeArchived: false }, context),
    listEpisodeSummariesForWorkForUser({ workId: parsedWorkId.data.workId }, context),
  ]);

  if (!workResult.success) {
    if (workResult.error.code === "NOT_FOUND") {
      notFound();
    }
    throw new Error("작품 정보를 불러오지 못했습니다.");
  }

  if (!episodesResult.success) {
    throw new Error("회차 목록을 불러오지 못했습니다.");
  }

  const episodes = episodesResult.data.episodes;

  return (
    <EpisodesPageContent work={workResult.data.work} initialEpisodes={episodes} />
  );
}
