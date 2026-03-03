import { RELATION_PRESETS } from "@/features/codex/relations/relation-presets";
import { NewCodexEntryPageClient } from "./new-codex-entry-page-client";

interface NewCodexEntryPageProps {
  params: Promise<{ workId: string }>;
}

export default async function NewCodexEntryPage({ params }: NewCodexEntryPageProps) {
  const { workId } = await params;

  return (
    <NewCodexEntryPageClient
      workId={workId}
      presets={[...RELATION_PRESETS]}
    />
  );
}

