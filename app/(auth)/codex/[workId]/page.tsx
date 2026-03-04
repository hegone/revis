import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAuthWithClient } from "@/core/auth/auth-session";
import { logger } from "@/core/utils/logger";
import { listCodexEntriesForWorkForUser } from "@/features/codex/services/codex-service";
import { codexRepository } from "@/features/codex/data/codex-repository";
import { codexEntryLinksRepository } from "@/features/codex/data/codex-entry-links-repository";
import { CodexPageContent } from "@/features/codex/ui/components/codex-page-content";
import CodexLoading from "./loading";

export const metadata: Metadata = {
  title: "코덱스 — Revis",
};

interface CodexPageProps {
  params: Promise<{ workId: string }>;
}

export default async function CodexPage({ params }: CodexPageProps) {
  const { workId } = await params;
  const { user, supabaseClient } = await requireAuthWithClient({
    trustProxyHeaders: true,
  });
  const serviceContext = { supabaseClient, user };

  const [entriesResult, entryLinks] = await Promise.all([
    listCodexEntriesForWorkForUser({ workId }, {
      ...serviceContext,
      codexRepository,
    }),
    codexEntryLinksRepository.listForWork(supabaseClient, workId).catch((error) => {
      logger.warn(
        "codex_page.entry_links_preload_failed",
        { userId: user.id, workId },
        error,
      );
      return [];
    }),
  ]);

  if (!entriesResult.success) {
    throw new Error("코덱스 목록을 불러오지 못했습니다.");
  }

  const entries = entriesResult.data.entries;

  return (
    <Suspense fallback={<CodexLoading />}>
      <CodexPageContent
        workId={workId}
        initialEntries={entries}
        initialEntryLinks={entryLinks}
      />
    </Suspense>
  );
}
