"use client";

import { useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { ChevronLeft, Plus } from "lucide-react";
import type { Work } from "@/core/types/work";
import type { EpisodeStatus, EpisodeSummary } from "@/core/types/episode";
import { Badge } from "@/core/ui/badge";
import { Button } from "@/core/ui/button";
import { logger } from "@/core/utils/logger";
import {
  getGenreDisplayList,
  getPlatformDisplayList,
  WORK_STATUS_DISPLAY,
  EPISODE_STATUS_DISPLAY,
} from "@/features/works/ui/constants";
import { GenreBadge } from "@/features/works/ui/components/genre-badge";
import { PlatformBadge } from "@/features/works/ui/components/platform-badge";
import {
  createEpisodeAction,
  deleteEpisodeAction,
  reorderEpisodesAction,
  updateEpisodeAction,
} from "@/features/works/actions";

function EpisodeListSkeleton() {
  return (
    <div className="space-y-1.5" aria-hidden="true">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-lg border border-border-light px-4 py-3"
        >
          <div className="h-4 w-8 animate-pulse rounded bg-border-light" />
          <div className="h-4 w-48 animate-pulse rounded bg-border-light" />
          <div className="flex-1" />
          <div className="h-4 w-16 animate-pulse rounded bg-border-light" />
          <div className="h-4 w-20 animate-pulse rounded bg-border-light" />
        </div>
      ))}
    </div>
  );
}

const LazyEpisodeList = dynamic(
  () => import("./episode-list").then((m) => ({ default: m.EpisodeList })),
  { ssr: false, loading: () => <EpisodeListSkeleton /> },
);

const LazyCreateEpisodeModal = dynamic(
  () => import("./create-episode-modal").then((m) => ({ default: m.CreateEpisodeModal })),
  { ssr: false },
);

interface EpisodesPageContentProps {
  work: Work;
  initialEpisodes: EpisodeSummary[];
}

const EPISODE_STATUS_KEYS: EpisodeStatus[] = [
  "draft",
  "reviewing",
  "proofread",
  "ready",
  "published",
];

export function EpisodesPageContent({
  work,
  initialEpisodes,
}: EpisodesPageContentProps) {
  const router = useRouter();
  const [episodes, setEpisodes] = useState(initialEpisodes);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const reorderInFlightRef = useRef(false);
  const lastConfirmedEpisodesRef = useRef(initialEpisodes);

  const genres = getGenreDisplayList(work.genre);
  const platforms = getPlatformDisplayList(work.platform);
  const status = WORK_STATUS_DISPLAY[work.status];
  const totalChars = episodes.reduce((sum, ep) => sum + ep.charCount, 0);
  const nextEpisodeNumber =
    episodes.length > 0
      ? Math.max(...episodes.map((ep) => ep.episodeNumber)) + 1
      : 1;

  // --- Handlers ---

  const handleCreateEpisode = useCallback(
    async (title: string) => {
      if (reorderInFlightRef.current) {
        return {
          success: false,
          error: {
            code: "REORDER_IN_FLIGHT",
            message: "회차 순서를 변경하는 중에는 새 회차를 만들 수 없습니다.",
          },
        };
      }

      const currentMaxEpisodeNumber =
        episodes.length > 0
          ? Math.max(...episodes.map((ep) => ep.episodeNumber))
          : 0;

      const actionResult = await createEpisodeAction({
        workId: work.id,
        episodeNumber: currentMaxEpisodeNumber + 1,
        episodeType: "main",
        title: title || undefined,
      });

      if (actionResult.success) {
        setEpisodes((prev) => {
          const nextEpisodes = [...prev, actionResult.data.episode];
          lastConfirmedEpisodesRef.current = nextEpisodes;
          return nextEpisodes;
        });
        setShowCreateModal(false);
      }

      return actionResult;
    },
    [work.id, episodes],
  );

  const handleDeleteEpisode = useCallback(
    async (episodeId: string) => {
      const rollbackSnapshot = [...lastConfirmedEpisodesRef.current];

      // Optimistic removal
      setEpisodes((prev) => prev.filter((ep) => ep.id !== episodeId));

      const actionResult = await deleteEpisodeAction({
        workId: work.id,
        episodeId,
      });

      if (actionResult.success) {
        lastConfirmedEpisodesRef.current = actionResult.data.episodes;
        setEpisodes(actionResult.data.episodes);
      } else {
        // Restore deleted rows while preserving successful concurrent updates.
        const latestConfirmedEpisodes = lastConfirmedEpisodesRef.current;
        const latestById = new Map(
          latestConfirmedEpisodes.map((episode) => [episode.id, episode]),
        );
        const rollbackIds = new Set(rollbackSnapshot.map((episode) => episode.id));

        const restoredEpisodes = rollbackSnapshot.map(
          (episode) => latestById.get(episode.id) ?? episode,
        );
        for (const episode of latestConfirmedEpisodes) {
          if (!rollbackIds.has(episode.id)) {
            restoredEpisodes.push(episode);
          }
        }

        restoredEpisodes.sort(
          (leftEpisode, rightEpisode) =>
            leftEpisode.episodeNumber - rightEpisode.episodeNumber ||
            leftEpisode.id.localeCompare(rightEpisode.id),
        );
        lastConfirmedEpisodesRef.current = restoredEpisodes;
        setEpisodes(restoredEpisodes);
      }
    },
    [work.id],
  );

  const handleRenameEpisode = useCallback(
    async (episodeId: string, title: string) => {
      // Optimistic update
      setEpisodes((prev) =>
        prev.map((ep) => (ep.id === episodeId ? { ...ep, title } : ep)),
      );

      const actionResult = await updateEpisodeAction({
        workId: work.id,
        episodeId,
        title,
      });

      if (!actionResult.success) {
        setEpisodes(lastConfirmedEpisodesRef.current);
      } else {
        setEpisodes((prev) => {
          lastConfirmedEpisodesRef.current = prev;
          return prev;
        });
      }
    },
    [work.id],
  );

  const handleReorderEpisodes = useCallback(
    async (orderedIds: string[]) => {
      if (reorderInFlightRef.current) return;

      reorderInFlightRef.current = true;
      setIsReordering(true);
      const rollbackEpisodesSnapshot = [...lastConfirmedEpisodesRef.current];

      // Build optimistic reorder from orderedIds
      const episodeMap = new Map(episodes.map((ep) => [ep.id, ep]));
      const optimisticEpisodes = orderedIds
        .map((epId, idx) => {
          const ep = episodeMap.get(epId);
          return ep ? { ...ep, episodeNumber: idx + 1 } : null;
        })
        .filter((ep): ep is EpisodeSummary => ep !== null);

      setEpisodes(optimisticEpisodes);

      try {
        const actionResult = await reorderEpisodesAction({
          workId: work.id,
          episodeIds: orderedIds,
        });

        if (actionResult.success) {
          lastConfirmedEpisodesRef.current = actionResult.data.episodes;
          setEpisodes(actionResult.data.episodes);
        } else {
          setEpisodes(rollbackEpisodesSnapshot);
        }
      } catch (error: unknown) {
        logger.error("works_ui.reorder_episodes.dnd_failed", { workId: work.id }, error);
        setEpisodes(rollbackEpisodesSnapshot);
      } finally {
        reorderInFlightRef.current = false;
        setIsReordering(false);
      }
    },
    [work.id, episodes],
  );

  const handleEpisodeClick = useCallback(
    (episodeId: string) => {
      router.push(`/editor/${work.id}/${episodeId}`);
    },
    [router, work.id],
  );

  // --- Status counts ---
  const initialCounts: Record<EpisodeStatus, number> = {
    draft: 0,
    reviewing: 0,
    proofread: 0,
    ready: 0,
    published: 0,
  };
  const statusCounts = episodes.reduce(
    (acc, ep) => {
      acc[ep.status]++;
      return acc;
    },
    { ...initialCounts },
  );

  return (
    <main className="flex-1 p-7">
      {/* Back button */}
      <Link
        href="/works"
        className="mb-4 flex items-center gap-1 text-sm text-ink-muted transition-colors hover:text-coral"
      >
        <ChevronLeft size={16} />
        작품 목록
      </Link>

      {/* Work info header */}
      <div className="mb-6">
        <h1 className="mb-1.5 text-xl font-bold">{work.title}</h1>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {genres.map((g, idx) => (
            <GenreBadge key={idx} label={g.label} color={g.color} />
          ))}
          {platforms.map((plat) => (
            <PlatformBadge key={plat.value} label={plat.label} />
          ))}
          <Badge variant={status.variant}>{status.label}</Badge>
        </div>
        <p className="text-sm font-light text-ink-muted">
          {episodes.length}개 회차 · 총 {(totalChars / 10000).toFixed(1)}만 자
        </p>
      </div>

      {/* Actions bar */}
      <div className="mb-4 flex items-center justify-between">
        {/* Status filter chips */}
        <div className="flex flex-wrap gap-2">
          {EPISODE_STATUS_KEYS.map((key) => {
            const display = EPISODE_STATUS_DISPLAY[key];
            const colorVar =
              display.variant === "muted" ? "ink-muted" : display.variant;
            return (
              <span
                key={key}
                className="rounded-md bg-bg-alt px-3 py-1 text-xs text-ink-muted"
              >
                {display.label}{" "}
                <span
                  className="font-mono font-semibold"
                  style={{ color: `var(--${colorVar})` }}
                >
                  {statusCounts[key]}
                </span>
              </span>
            );
          })}
        </div>

        <Button
          variant="coral"
          size="sm"
          onClick={() => setShowCreateModal(true)}
          disabled={isReordering}
          className="gap-1.5"
        >
          <Plus size={14} />
          새 회차
        </Button>
      </div>

      {/* Episode list */}
      <LazyEpisodeList
        episodes={episodes}
        onDelete={handleDeleteEpisode}
        onEpisodeClick={handleEpisodeClick}
        onRenameEpisode={handleRenameEpisode}
        onReorderEpisodes={handleReorderEpisodes}
        onCreateClick={() => setShowCreateModal(true)}
      />

      {/* Create modal — gated to defer chunk load until needed */}
      {showCreateModal && (
        <LazyCreateEpisodeModal
          open
          onClose={() => setShowCreateModal(false)}
          onSubmit={handleCreateEpisode}
          nextEpisodeNumber={nextEpisodeNumber}
        />
      )}
    </main>
  );
}
