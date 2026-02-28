"use client";

import { useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Plus } from "lucide-react";
import type { Work } from "@/core/types/work";
import type { Episode, EpisodeStatus } from "@/core/types/episode";
import { Badge } from "@/core/ui/badge";
import { Button } from "@/core/ui/button";
import { logger } from "@/core/utils/logger";
import {
  getGenreDisplayList,
  getPlatformDisplayList,
  WORK_STATUS_DISPLAY,
  EPISODE_STATUS_DISPLAY,
} from "@/features/works/ui/constants";
import { EpisodeList } from "@/features/works/ui/components/episode-list";
import { CreateEpisodeModal } from "@/features/works/ui/components/create-episode-modal";
import { DeleteEpisodeModal } from "@/features/works/ui/components/delete-episode-modal";
import { GenreBadge } from "@/features/works/ui/components/genre-badge";
import { PlatformBadge } from "@/features/works/ui/components/platform-badge";
import {
  createEpisodeAction,
  deleteEpisodeAction,
  reorderEpisodesAction,
} from "@/features/works/actions";

interface EpisodesPageContentProps {
  work: Work;
  initialEpisodes: Episode[];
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
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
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
        router.push(`/editor/${work.id}/${actionResult.data.episode.id}`);
      }

      return actionResult;
    },
    [work.id, episodes, router],
  );

  const handleDeleteEpisode = useCallback(
    async (episodeId: string) => {
      if (reorderInFlightRef.current) {
        return {
          success: false,
          error: {
            code: "REORDER_IN_FLIGHT",
            message: "회차 순서를 변경하는 중에는 회차를 삭제할 수 없습니다.",
          },
        };
      }

      const actionResult = await deleteEpisodeAction({
        workId: work.id,
        episodeId,
      });

      if (actionResult.success) {
        setEpisodes((prev) => {
          const nextEpisodes = prev.filter((ep) => ep.id !== episodeId);
          lastConfirmedEpisodesRef.current = nextEpisodes;
          return nextEpisodes;
        });
        setDeleteTargetId(null);
      }

      return actionResult;
    },
    [work.id],
  );

  const handleMoveEpisode = useCallback(
    async (index: number, direction: -1 | 1) => {
      if (reorderInFlightRef.current) return;
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= episodes.length) return;

      reorderInFlightRef.current = true;
      setIsReordering(true);
      const rollbackEpisodesSnapshot = [...lastConfirmedEpisodesRef.current];

      const newEpisodes = [...episodes];
      [newEpisodes[index], newEpisodes[targetIndex]] = [
        newEpisodes[targetIndex],
        newEpisodes[index],
      ];

      // Optimistic update
      setEpisodes(newEpisodes);

      try {
        const actionResult = await reorderEpisodesAction({
          workId: work.id,
          episodeIds: newEpisodes.map((ep) => ep.id),
        });

        if (actionResult.success) {
          lastConfirmedEpisodesRef.current = actionResult.data.episodes;
          setEpisodes(actionResult.data.episodes);
        } else {
          setEpisodes(rollbackEpisodesSnapshot);
        }
      } catch (error: unknown) {
        logger.error("works_ui.reorder_episodes.failed", { workId: work.id }, error);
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
      <button
        onClick={() => router.push("/works")}
        className="mb-4 flex items-center gap-1 text-sm text-ink-muted transition-colors hover:text-coral"
      >
        <ChevronLeft size={16} />
        작품 목록
      </button>

      {/* Work info header */}
      <div className="mb-6">
        <div className="mb-2 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {genres.map((g, idx) => (
              <GenreBadge key={idx} label={g.label} color={g.color} />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {platforms.map((plat) => (
              <PlatformBadge key={plat.value} label={plat.label} />
            ))}
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
        </div>
        <h1 className="mb-1 text-xl font-bold">{work.title}</h1>
        <p className="text-sm font-light text-ink-muted">
          {episodes.length}개 회차 · 총 {(totalChars / 10000).toFixed(1)}만 자
        </p>
      </div>

      {/* Actions bar */}
      <div className="mb-4 flex items-center justify-between">
        {/* Status filter chips */}
        <div className="flex gap-2">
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
      <EpisodeList
        episodes={episodes}
        onMoveUp={(index) => handleMoveEpisode(index, -1)}
        onMoveDown={(index) => handleMoveEpisode(index, 1)}
        onDelete={(episodeId) => {
          if (reorderInFlightRef.current) return;
          setDeleteTargetId(episodeId);
        }}
        onEpisodeClick={handleEpisodeClick}
      />

      {/* Create modal */}
      <CreateEpisodeModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateEpisode}
        nextEpisodeNumber={nextEpisodeNumber}
      />

      {/* Delete modal */}
      <DeleteEpisodeModal
        open={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={async () => {
          if (reorderInFlightRef.current) {
            return {
              success: false,
              error: {
                message: "회차 순서를 변경하는 중에는 회차를 삭제할 수 없습니다.",
              },
            };
          }
          if (!deleteTargetId) {
            return { success: false };
          }
          return handleDeleteEpisode(deleteTargetId);
        }}
      />
    </main>
  );
}
