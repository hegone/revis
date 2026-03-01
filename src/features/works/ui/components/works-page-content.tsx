"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { FolderOpen, Lock } from "lucide-react";
import type { Work, UserPlan } from "@/core/types/work";
import { Button } from "@/core/ui/button";
import { EmptyState } from "@/core/ui/empty-state";
import { WorkCard } from "@/features/works/ui/components/work-card";
import { CreateWorkModal } from "@/features/works/ui/components/create-work-modal";
import { EditWorkModal } from "@/features/works/ui/components/edit-work-modal";
import { PlanLimitBanner } from "@/features/works/ui/components/plan-limit-banner";
import { ArchiveWorkModal } from "@/features/works/ui/components/archive-work-modal";
import { archiveWorkAction } from "@/features/works/actions";

interface EpisodeStats {
  episodeCount: number;
  charCount: number;
}

interface WorksPageContentProps {
  works: Work[];
  userPlan: UserPlan;
  episodeStatsMap?: Record<string, EpisodeStats>;
}

export function WorksPageContent({ works: initialWorks, userPlan, episodeStatsMap = {} }: WorksPageContentProps) {
  const router = useRouter();
  const [works, setWorks] = useState(initialWorks);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Work | null>(null);
  const [editTarget, setEditTarget] = useState<Work | null>(null);
  const [loadingWorkId, setLoadingWorkId] = useState<string | null>(null);

  const canCreate = userPlan === "free" ? works.length < 1 : true;

  useEffect(() => {
    works.forEach((work) => {
      void router.prefetch(`/works/${work.id}`);
    });
  }, [router, works]);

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

  return (
    <main className="flex-1 p-7">
      {/* Full-screen loading overlay */}
      {loadingWorkId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="h-8 w-8 animate-spin rounded-full border-[3px] border-t-transparent"
            style={{ borderColor: "var(--border-light)", borderTopColor: "var(--coral)" }}
          />
        </div>
      )}

      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">내 작품</h1>
          <p className="mt-0.5 text-sm font-light text-ink-muted">
            {works.length}개의 작품 · {userPlan === "free" ? "Free 플랜 (최대 1작품)" : `${userPlan} 플랜`}
          </p>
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

      {/* Grid */}
      {works.length > 0 ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {works.map((work) => (
            <WorkCard
              key={work.id}
              work={work}
              episodeCount={episodeStatsMap[work.id]?.episodeCount ?? null}
              charCount={episodeStatsMap[work.id]?.charCount ?? null}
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
          title="아직 작품이 없어요"
          description="새 작품을 만들어 첫 이야기를 시작해보세요."
        />
      )}

      {/* Create modal */}
      <CreateWorkModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={handleWorkCreated}
      />

      {/* Edit modal */}
      {editTarget && (
        <EditWorkModal
          open={editTarget !== null}
          onClose={() => setEditTarget(null)}
          onUpdated={handleWorkUpdated}
          work={editTarget}
        />
      )}

      {/* Archive modal */}
      <ArchiveWorkModal
        open={archiveTarget !== null}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() =>
          archiveTarget
            ? handleArchiveWork(archiveTarget.id)
            : Promise.resolve({ success: false })
        }
        workTitle={archiveTarget?.title ?? ""}
      />
    </main>
  );
}
