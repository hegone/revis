import type { AuthenticatedUser } from "@/core/auth/auth-session";
import { episodeVersionsRepository as defaultEpisodeVersionsRepository } from "@/features/works/data/episode-versions-repository";
import { episodesRepository as defaultEpisodesRepository } from "@/features/works/data/episodes-repository";
import { worksRepository as defaultWorksRepository } from "@/features/works/data/works-repository";

export type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

/**
 * Represents dependencies required by works service functions.
 */
export interface WorksServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  worksRepository?: typeof defaultWorksRepository;
  episodesRepository?: typeof defaultEpisodesRepository;
  episodeVersionsRepository?: typeof defaultEpisodeVersionsRepository;
}

/**
 * Resolves the works repository for service execution.
 */
export function getWorksRepository(context: WorksServiceContext) {
  return context.worksRepository ?? defaultWorksRepository;
}

/**
 * Resolves the episodes repository for service execution.
 */
export function getEpisodesRepository(context: WorksServiceContext) {
  return context.episodesRepository ?? defaultEpisodesRepository;
}

/**
 * Resolves the episode versions repository for service execution.
 */
export function getEpisodeVersionsRepository(context: WorksServiceContext) {
  return context.episodeVersionsRepository ?? defaultEpisodeVersionsRepository;
}

export { defaultEpisodesRepository, defaultEpisodeVersionsRepository, defaultWorksRepository };
