import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAuthWithClient } from "@/core/auth/auth-session";
import { codexRepository } from "@/features/codex/data/codex-repository";
import { codexChangelogRepository } from "@/features/codex/data/codex-changelog-repository";
import { codexEntryLinksRepository } from "@/features/codex/data/codex-entry-links-repository";
import { CodexEntryPageContent } from "@/features/codex/ui/components/codex-entry-page-content";
import { RELATION_PRESETS } from "@/features/codex/relations/relation-presets";

interface EntryPageProps {
  params: Promise<{ workId: string; entryId: string }>;
}

export async function generateMetadata({ params }: EntryPageProps): Promise<Metadata> {
  const { workId, entryId } = await params;
  const { supabaseClient } = await requireAuthWithClient({
    trustProxyHeaders: true,
  });

  const entry = await codexRepository.getCodexEntryByIdForWork(
    supabaseClient,
    workId,
    entryId,
  );

  return {
    title: entry ? `${entry.name} — 코덱스 — Revis` : "코덱스 — Revis",
  };
}

export default async function CodexEntryPage({ params }: EntryPageProps) {
  const { workId, entryId } = await params;
  const { supabaseClient } = await requireAuthWithClient({
    trustProxyHeaders: true,
  });

  const [entry, changelog, entryLinks, allEntries] = await Promise.all([
    codexRepository.getCodexEntryByIdForWork(supabaseClient, workId, entryId),
    codexChangelogRepository.listChangelogForEntry(supabaseClient, entryId),
    codexEntryLinksRepository.listForEntryWithDetails(supabaseClient, workId, entryId),
    codexRepository.listCodexEntriesForWork(supabaseClient, workId),
  ]);

  if (!entry) notFound();

  return (
    <CodexEntryPageContent
      entry={entry}
      changelog={changelog}
      entryLinks={entryLinks}
      allEntries={allEntries}
      presets={[...RELATION_PRESETS]}
      workId={workId}
    />
  );
}
