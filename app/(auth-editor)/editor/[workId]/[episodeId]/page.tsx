import { notFound } from "next/navigation";
import { getEpisodeInputSchema, listEpisodesInputSchema } from "@/core/types/episode";
import { getWorkInputSchema } from "@/core/types/work";
import { requireAuthWithClient } from "@/core/auth/auth-session";
import { logger } from "@/core/utils/logger";
import {
  getEpisodeForWorkForUser,
  getWorkForUser,
  listEpisodeSummariesForWorkForUser,
} from "@/features/works/services/works-service";
import { codexRepository } from "@/features/codex/data/codex-repository";
import { codexEntryLinksRepository } from "@/features/codex/data/codex-entry-links-repository";
import { EditorPageContent } from "@/features/editor/ui/components/editor-page-content";
import { CodexSidebarContent } from "@/features/codex/ui/components/codex-sidebar-content";
import { TextSelectionBar } from "@/features/codex/ui/components/text-selection-bar";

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

  const { user, supabaseClient } = await requireAuthWithClient({
    trustProxyHeaders: true,
  });
  const context = { supabaseClient, user };

  const [workResult, episodeResult, episodesResult, codexEntries, codexLinks] =
    await Promise.all([
      getWorkForUser(getWorkInputSchema.parse({ workId }), context),
      getEpisodeForWorkForUser(parsedEpisodeParams.data, context),
      listEpisodeSummariesForWorkForUser(
        listEpisodesInputSchema.parse({ workId }),
        context,
      ),
      codexRepository
        .listCodexEntriesForWork(supabaseClient, workId)
        .catch((error) => {
          logger.warn("editor.codex_preload.entries_failed", { workId }, error);
          return null;
        }),
      codexEntryLinksRepository
        .listForWork(supabaseClient, workId)
        .catch((error) => {
          logger.warn("editor.codex_preload.links_failed", { workId }, error);
          return null;
        }),
    ]);

  if (!workResult.success || !episodeResult.success || !episodesResult.success) {
    notFound();
  }

  const { episode } = episodeResult.data;
  if (!episode) {
    notFound();
  }

  const episodeText = episode.contentText ?? "";
  const codexSidebar = (
    <CodexSidebarContent
      workId={workId}
      episodeText={episodeText}
      initialEntries={codexEntries ?? undefined}
      initialLinks={codexLinks ?? undefined}
    />
  );
  const textSelectionBar = <TextSelectionBar workId={workId} />;

  return (
    <EditorPageContent
      work={workResult.data.work}
      episode={episode}
      episodes={episodesResult.data.episodes}
      codexSidebar={codexSidebar}
      textSelectionBar={textSelectionBar}
    />
  );
}
