import { notFound } from "next/navigation";
import { requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import {
  getWorkForUser,
  listEpisodesForWorkForUser,
} from "@/features/works/services/works-service";
import { EpisodesPageContent } from "@/features/works/ui/components/episodes-page-content";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ workId: string }>;
}) {
  // Await params per Next.js 16 async-params requirement
  await params;
  return { title: "회차 관리 — Revis" };
}

export default async function WorkDetailPage({
  params,
}: {
  params: Promise<{ workId: string }>;
}) {
  const { workId } = await params;

  const [user, supabaseClient] = await Promise.all([
    requireAuth(),
    createServerSupabaseClient(),
  ]);

  const context = { supabaseClient, user };

  const [workResult, episodesResult] = await Promise.all([
    getWorkForUser({ workId, includeArchived: false }, context),
    listEpisodesForWorkForUser({ workId }, context),
  ]);

  if (!workResult.success) {
    notFound();
  }

  const episodes = episodesResult.success ? episodesResult.data.episodes : [];

  return (
    <EpisodesPageContent work={workResult.data.work} initialEpisodes={episodes} />
  );
}
