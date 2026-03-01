import { notFound } from "next/navigation";
import { getEpisodeInputSchema, listEpisodesInputSchema } from "@/core/types/episode";
import { getWorkInputSchema } from "@/core/types/work";
import { requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import {
  getEpisodeForWorkForUser,
  getWorkForUser,
  listEpisodeSummariesForWorkForUser,
} from "@/features/works/services/works-service";
import { EditorPageContent } from "@/features/editor/ui/components/editor-page-content";

export const metadata = {
  title: "에디터 — Revis",
};

export default async function EditorPage({
  params,
}: {
  params: Promise<{ workId: string; episodeId: string }>;
}) {
  const { workId, episodeId } = await params;

  const parsedEpisodeParams = getEpisodeInputSchema.safeParse({ workId, episodeId });
  if (!parsedEpisodeParams.success) {
    notFound();
  }

  const [supabaseClient, user] = await Promise.all([
    createServerSupabaseClient(),
    requireAuth(),
  ]);
  const context = { supabaseClient, user };

  const [workResult, episodeResult, episodesResult] = await Promise.all([
    getWorkForUser(getWorkInputSchema.parse({ workId }), context),
    getEpisodeForWorkForUser(parsedEpisodeParams.data, context),
    listEpisodeSummariesForWorkForUser(
      listEpisodesInputSchema.parse({ workId }),
      context,
    ),
  ]);

  if (!workResult.success || !episodeResult.success || !episodesResult.success) {
    notFound();
  }

  const { episode } = episodeResult.data;
  if (!episode) {
    notFound();
  }

  return (
    <EditorPageContent
      work={workResult.data.work}
      episode={episode}
      episodes={episodesResult.data.episodes}
    />
  );
}
