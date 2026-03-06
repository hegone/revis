import { notFound } from "next/navigation";
import { requireAuthWithClient } from "@/core/auth/auth-session";
import { getWorkInputSchema } from "@/core/types/work";
import { getWorkForUser } from "@/features/works/services/works-service";
import { RELATION_PRESETS } from "@/features/codex/relations/relation-presets";
import { NewCodexEntryPageClient } from "./new-codex-entry-page-client";

interface NewCodexEntryPageProps {
  params: Promise<{ workId: string }>;
}

export default async function NewCodexEntryPage({ params }: NewCodexEntryPageProps) {
  const { workId } = await params;
  const parsedWorkId = getWorkInputSchema.safeParse({ workId });
  if (!parsedWorkId.success) {
    notFound();
  }

  const { user, supabaseClient } = await requireAuthWithClient({
    trustProxyHeaders: true,
  });

  const workResult = await getWorkForUser(
    { workId: parsedWorkId.data.workId },
    { supabaseClient, user },
  );
  if (!workResult.success) {
    notFound();
  }

  return (
    <NewCodexEntryPageClient
      workId={workId}
      workName={workResult.data.work.title}
      presets={[...RELATION_PRESETS]}
    />
  );
}
