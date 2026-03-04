"use client";

import { useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { FolderOpen, Lock } from "lucide-react";
import type { Work, UserPlan } from "@/core/types/work";
import type { EpisodeStatusBreakdown } from "@/core/types/episode";
import { Button } from "@/core/ui/button";
import { EmptyState } from "@/core/ui/empty-state";
import { WorkCard } from "@/features/works/ui/components/work-card";
import { PlanLimitBanner } from "@/features/works/ui/components/plan-limit-banner";
import { SummaryStatsBar } from "@/features/works/ui/components/summary-stats-bar";
import {
  StatusFilterTabs,
  type StatusFilter,
} from "@/features/works/ui/components/status-filter-tabs";
import { archiveWorkAction } from "@/features/works/actions";

const LazyCreateWorkModal = dynamic(
  () => import("./create-work-modal").then((m) => ({ default: m.CreateWorkModal })),
  { ssr: false },
);

const LazyEditWorkModal = dynamic(
  () => import("./edit-work-modal").then((m) => ({ default: m.EditWorkModal })),
  { ssr: false },
);

const LazyArchiveWorkModal = dynamic(
  () => import("./archive-work-modal").then((m) => ({ default: m.ArchiveWorkModal })),
  { ssr: false },
);

interface EpisodeStats {
  episodeCount: number;
  charCount: number;
}

interface WorksPageContentProps {
  works: Work[];
  userPlan: UserPlan;
  episodeStatsMap?: Record<string, EpisodeStats>;
  statusBreakdownMap?: Record<string, EpisodeStatusBreakdown>;
  todayChars?: number;
}

const FILTER_EMPTY_MESSAGES: Record<StatusFilter, string> = {
  all: "아직 작품이 없어요",
  active: "집필중인 작품이 없어요",
  completed: "완결된 작품이 없어요",
  hiatus: "휴재 중인 작품이 없어요",
};

export function WorksPageContent({
  works: initialWorks,
  userPlan,
  episodeStatsMap = {},
  statusBreakdownMap = {},
  todayChars = 0,
}: WorksPageContentProps) {
  const router = useRouter();
  const [works, setWorks] = useState(initialWorks);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Work | null>(null);
  const [editTarget, setEditTarget] = useState<Work | null>(null);
  const [loadingWorkId, setLoadingWorkId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<StatusFilter>("all");

  const canCreate = userPlan === "free" ? works.length < 1 : true;

  const filteredWorks = useMemo(
    () =>
      activeFilter === "all"
        ? works
        : works.filter((w) => w.status === activeFilter),
    [works, activeFilter],
  );

  const filterCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      all: works.length,
      active: 0,
      completed: 0,
      hiatus: 0,
    };
    for (const work of works) {
      if (work.status in counts) {
        counts[work.status as StatusFilter]++;
      }
    }
    return counts;
  }, [works]);

  const totalEpisodes = useMemo(
    () =>
      Object.values(episodeStatsMap).reduce(
        (sum, s) => sum + s.episodeCount,
        0,
      ),
    [episodeStatsMap],
  );

  const totalChars = useMemo(
    () =>
      Object.values(episodeStatsMap).reduce((sum, s) => sum + s.charCount, 0),
    [episodeStatsMap],
  );

  const handleWorkCreated = useCallback((newWork: Work) => {
    setWorks((prev) => [newWork, ...prev]);
    setShowCreateModal(false);
  }, []);

  const handleWorkUpdated = useCallback((updatedWork: Work) => {
    setWorks((prev) =>
      prev.map((w) => (w.id === updatedWork.id ? updatedWork : w)),
    );
  }, []);

  const handleWorkClick = useCallback(
    (workId: string) => {
      setLoadingWorkId(workId);
      router.push(`/works/${workId}`);
    },
    [router],
  );

  const handleArchiveWork = useCallback(
    async (workId: string) => {
      const actionResult = await archiveWorkAction({ workId });

      if (actionResult.success) {
        setWorks((prev) => prev.filter((w) => w.id !== workId));
        setArchiveTarget(null);
      }

      return actionResult;
    },
    [],
  );

  const planLabel =
    userPlan === "free"
      ? "Free 플랜 · 최대 1작품"
      : `${userPlan.charAt(0).toUpperCase() + userPlan.slice(1)} 플랜`;

  return (
    <main className="flex-1 p-7">
      {/* Header */}
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">내 작품</h1>
          <p className="mt-0.5 text-xs text-ink-muted">{planLabel}</p>
        </div>
        <Button
          variant={canCreate ? "coral" : "secondary"}
          onClick={() => canCreate && setShowCreateModal(true)}
          disabled={!canCreate}
          className="gap-1.5"
        >
          {canCreate ? "+" : <Lock size={14} />}
          새 작품 만들기
        </Button>
      </div>

      {/* Plan limit banner */}
      {!canCreate && <PlanLimitBanner className="mb-4" />}

      {/* Summary Stats */}
      <div className="mb-5">
        <SummaryStatsBar
          workCount={works.length}
          totalEpisodes={totalEpisodes}
          totalChars={totalChars}
          todayChars={todayChars}
        />
      </div>

      {/* Filter Tabs */}
      <div className="mb-5">
        <StatusFilterTabs
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          counts={filterCounts}
        />
      </div>

      {/* Grid */}
      {filteredWorks.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredWorks.map((work) => (
            <WorkCard
              key={work.id}
              work={work}
              episodeCount={episodeStatsMap[work.id]?.episodeCount ?? null}
              charCount={episodeStatsMap[work.id]?.charCount ?? null}
              statusBreakdown={statusBreakdownMap[work.id] ?? null}
              loading={loadingWorkId === work.id}
              onClick={() => handleWorkClick(work.id)}
              onArchive={() => setArchiveTarget(work)}
              onEdit={() => setEditTarget(work)}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FolderOpen size={24} />}
          title={FILTER_EMPTY_MESSAGES[activeFilter]}
          description={
            activeFilter === "all"
              ? "새 작품을 만들어 첫 이야기를 시작해보세요."
              : ""
          }
        />
      )}

      {/* Create modal — gated to defer chunk load until needed */}
      {showCreateModal && (
        <LazyCreateWorkModal
          open
          onClose={() => setShowCreateModal(false)}
          onCreated={handleWorkCreated}
        />
      )}

      {/* Edit modal */}
      {editTarget && (
        <LazyEditWorkModal
          open={editTarget !== null}
          onClose={() => setEditTarget(null)}
          onUpdated={handleWorkUpdated}
          work={editTarget}
        />
      )}

      {/* Archive modal — gated to defer chunk load until needed */}
      {archiveTarget && (
        <LazyArchiveWorkModal
          open
          onClose={() => setArchiveTarget(null)}
          onConfirm={() => handleArchiveWork(archiveTarget.id)}
          workTitle={archiveTarget.title}
        />
      )}
    </main>
  );
}
