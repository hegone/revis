# REV-31 회차 목록 & 관리 UI 실행 계획

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Status:** In Progress
**Author:** Agent
**Created:** 2026-02-28
**Last Updated:** 2026-02-28
**Linear:** REV-31
**Parent:** REV-3
**Depends On:** REV-30 (core UI 컴포넌트, 레이아웃, globals.css)
**Design Reference:** `docs/design/revis-works.jsx` (lines 536–670, 735–820)
**Related Spec:** `docs/ARCHITECTURE.md`, `docs/DESIGN.md`

## Goal

작품 상세 페이지에서 회차 목록 조회, 생성, 삭제, 순서 변경(Up/Down) UI를 구현한다. 회차 클릭 시 에디터 경로로 진입할 수 있어야 한다 (에디터 페이지 자체는 placeholder).

**Architecture:** `src/app/(auth)/works/[workId]/page.tsx` Server Component에서 작품 + 회차 목록을 조회하고, Client Component로 전달. 뮤테이션(생성/삭제/순서변경)은 Client Component → Server Action.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 3, lucide-react, Vitest + RTL

---

## Context

- REV-30에서 구축된 인프라를 전제: `globals.css`, core UI(Badge, Modal, EmptyState, FloatingInput, ChipGroup), 레이아웃(AppShell, Sidebar, Header), `(auth)` route group
- 백엔드 Server Actions 존재:
  - `getWorkAction(input)` → `ActionResult<{ work: Work }>`
  - `listEpisodesAction(input)` → `ActionResult<{ episodes: Episode[] }>`
  - `createEpisodeAction(input)` → `ActionResult<{ episode: Episode }>`
  - `deleteEpisodeAction(input)` → `ActionResult<{ deleted: true }>`
  - `reorderEpisodesAction(input)` → `ActionResult<{ episodes: Episode[] }>`
  - `updateEpisodeStatusAction(input)` → `ActionResult<{ episode: Episode }>`
- `Episode` 타입 (`src/core/types/episode.ts`): `id`, `workId`, `episodeNumber`, `episodeType`, `title`, `charCount`, `status`, `updatedAt` 등
- 회차 상수 `EPISODE_STATUS_DISPLAY`는 REV-30 Task 4에서 `features/works/ui/constants.ts`에 정의됨

## Non-Goals

- 에디터(Tiptap) 구현 — 별도 이슈
- 드래그 앤 드롭 순서 변경 — MVP는 Up/Down 버튼
- 회차 상태 변경 UI (드롭다운으로 상태 전이) — Phase 2
- 회차 내용 미리보기 — Phase 2
- 실시간 갱신 (SWR/React Query)

---

## Steps

### Task 1: 작품 상세 라우트 + Server Component

**Files:**
- Create: `src/app/(auth)/works/[workId]/page.tsx` (Server Component)
- Create: `src/features/works/ui/components/episodes-page-content.tsx` (Client Component — 뼈대)

**Step 1: 라우트 파일 생성**

`src/app/(auth)/works/[workId]/page.tsx`:

```tsx
import { notFound } from "next/navigation";
import { requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { getWorkForUser, listEpisodesForWorkForUser } from "@/features/works/services/works-service";
import { EpisodesPageContent } from "@/features/works/ui/components/episodes-page-content";

export async function generateMetadata({ params }: { params: Promise<{ workId: string }> }) {
  // Dynamic metadata — will be refined after fetching work
  return { title: "회차 관리 — Revis" };
}

export default async function WorkDetailPage({ params }: { params: Promise<{ workId: string }> }) {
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
    <EpisodesPageContent
      work={workResult.data.work}
      initialEpisodes={episodes}
    />
  );
}
```

> Note: Next.js 16에서 `params`는 `Promise`이므로 `await params` 필요. Context7으로 확인할 것.

**Step 2: EpisodesPageContent 뼈대**

`src/features/works/ui/components/episodes-page-content.tsx`:

```tsx
"use client";

import type { Work } from "@/core/types/work";
import type { Episode } from "@/core/types/episode";

interface EpisodesPageContentProps {
  work: Work;
  initialEpisodes: Episode[];
}

export function EpisodesPageContent({ work, initialEpisodes }: EpisodesPageContentProps) {
  return (
    <main className="flex-1 p-7">
      <h1 className="text-xl font-bold">{work.title}</h1>
      <p className="text-sm text-ink-muted">{initialEpisodes.length}개 회차</p>
    </main>
  );
}
```

**Step 3: typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 4: Commit**

```bash
git add src/app/(auth)/works/[workId]/ src/features/works/ui/components/episodes-page-content.tsx
git commit -m "feat(rev-31): add work detail route + EpisodesPageContent skeleton"
```

---

### Task 2: 회차 목록 컴포넌트 (EpisodeList + 헤더)

**Files:**
- Create: `src/features/works/ui/components/episode-list.tsx`
- Create: `src/features/works/ui/components/episode-list.test.tsx`

**Step 1: 테스트 작성**

`src/features/works/ui/components/episode-list.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { EpisodeList } from "@/features/works/ui/components/episode-list";
import type { Episode } from "@/core/types/episode";

const mockEpisodes: Episode[] = [
  {
    id: "e1", workId: "w1", episodeNumber: 3, episodeType: "main",
    title: "피의 서약", contentJson: null, contentText: null,
    charCount: 5433, charCountWithSpaces: 6100, status: "published",
    writingTimeSeconds: 0, version: 1, lastSnapshotAt: null,
    createdAt: "2026-02-25T00:00:00Z", updatedAt: "2026-02-25T18:00:00Z",
  },
  {
    id: "e2", workId: "w1", episodeNumber: 2, episodeType: "main",
    title: "거짓된 동맹", contentJson: null, contentText: null,
    charCount: 6102, charCountWithSpaces: 6800, status: "draft",
    writingTimeSeconds: 0, version: 1, lastSnapshotAt: null,
    createdAt: "2026-02-24T00:00:00Z", updatedAt: "2026-02-24T18:00:00Z",
  },
];

describe("EpisodeList", () => {
  it("renders episode rows", () => {
    render(
      <EpisodeList
        episodes={mockEpisodes}
        onMoveUp={() => {}}
        onMoveDown={() => {}}
        onDelete={() => {}}
        onEpisodeClick={() => {}}
      />,
    );
    expect(screen.getByText("피의 서약")).toBeInTheDocument();
    expect(screen.getByText("거짓된 동맹")).toBeInTheDocument();
  });

  it("renders table header", () => {
    render(
      <EpisodeList
        episodes={mockEpisodes}
        onMoveUp={() => {}}
        onMoveDown={() => {}}
        onDelete={() => {}}
        onEpisodeClick={() => {}}
      />,
    );
    expect(screen.getByText("회차")).toBeInTheDocument();
    expect(screen.getByText("제목")).toBeInTheDocument();
    expect(screen.getByText("글자 수")).toBeInTheDocument();
    expect(screen.getByText("상태")).toBeInTheDocument();
  });

  it("shows empty state when no episodes", () => {
    render(
      <EpisodeList
        episodes={[]}
        onMoveUp={() => {}}
        onMoveDown={() => {}}
        onDelete={() => {}}
        onEpisodeClick={() => {}}
      />,
    );
    expect(screen.getByText("아직 회차가 없어요")).toBeInTheDocument();
  });
});
```

**Step 2: Run test, verify fail**

Run: `pnpm test src/features/works/ui/components/episode-list.test.tsx`
Expected: FAIL

**Step 3: EpisodeList 구현**

`src/features/works/ui/components/episode-list.tsx`:

```tsx
"use client";

import {
  GripVertical, ChevronUp, ChevronDown, Trash2, Clock,
} from "lucide-react";
import type { Episode } from "@/core/types/episode";
import { Badge } from "@/core/ui/badge";
import { EPISODE_STATUS_DISPLAY } from "@/features/works/ui/constants";

interface EpisodeListProps {
  episodes: Episode[];
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  onDelete: (episodeId: string) => void;
  onEpisodeClick: (episodeId: string) => void;
}

export function EpisodeList({
  episodes,
  onMoveUp,
  onMoveDown,
  onDelete,
  onEpisodeClick,
}: EpisodeListProps) {
  if (episodes.length === 0) {
    return (
      <div className="rounded-lg border border-border-light bg-surface">
        <div className="py-12 text-center">
          <p className="mb-1.5 text-sm font-medium text-ink-light">아직 회차가 없어요</p>
          <p className="text-sm font-light leading-relaxed text-ink-muted">
            새 회차를 만들어 집필을 시작해보세요.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border-light bg-surface">
      {/* Table header */}
      <div className="flex items-center gap-2.5 border-b border-border-light bg-bg-alt px-4 py-2.5 text-xs font-semibold text-ink-muted">
        <span className="w-8" />
        <span className="w-12 font-mono">회차</span>
        <span className="flex-1">제목</span>
        <span className="w-16 text-right font-mono">글자 수</span>
        <span className="w-20 text-center">상태</span>
        <span className="w-32 text-right">수정일</span>
        <span className="w-[70px]" />
      </div>

      {/* Rows */}
      {episodes.map((episode, index) => {
        const statusDisplay = EPISODE_STATUS_DISPLAY[episode.status];
        return (
          <div
            key={episode.id}
            className="flex items-center gap-2.5 border-b border-border-light px-4 py-3 transition-colors last:border-b-0 hover:bg-bg-alt"
          >
            {/* Grip */}
            <span className="flex w-8 justify-center text-ink-muted opacity-40">
              <GripVertical size={14} />
            </span>

            {/* Number */}
            <span className="w-12 font-mono text-sm font-semibold text-ink">
              {episode.episodeNumber}화
            </span>

            {/* Title */}
            <span
              className="flex-1 cursor-pointer truncate text-sm text-ink-light transition-colors hover:text-coral"
              onClick={() => onEpisodeClick(episode.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") onEpisodeClick(episode.id);
              }}
            >
              {episode.title ?? `${episode.episodeNumber}화`}
            </span>

            {/* Char count */}
            <span className="w-16 text-right font-mono text-xs text-ink-muted">
              {episode.charCount.toLocaleString()}
            </span>

            {/* Status */}
            <span className="flex w-20 justify-center">
              <Badge variant={statusDisplay.variant}>{statusDisplay.label}</Badge>
            </span>

            {/* Updated at */}
            <span className="flex w-32 items-center justify-end gap-1 text-xs text-ink-muted">
              <Clock size={14} />
              {episode.updatedAt.slice(0, 10)}
            </span>

            {/* Actions */}
            <span className="flex w-[70px] justify-end gap-0.5">
              <button
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light disabled:opacity-25"
                onClick={() => onMoveUp(index)}
                disabled={index === 0}
                aria-label="위로 이동"
              >
                <ChevronUp size={14} />
              </button>
              <button
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light disabled:opacity-25"
                onClick={() => onMoveDown(index)}
                disabled={index === episodes.length - 1}
                aria-label="아래로 이동"
              >
                <ChevronDown size={14} />
              </button>
              <button
                className="flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-error/5 hover:text-error"
                onClick={() => onDelete(episode.id)}
                aria-label="삭제"
              >
                <Trash2 size={14} />
              </button>
            </span>
          </div>
        );
      })}
    </div>
  );
}
```

**Step 4: Run test, verify pass**

Run: `pnpm test src/features/works/ui/components/episode-list.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/features/works/ui/components/episode-list.tsx src/features/works/ui/components/episode-list.test.tsx
git commit -m "feat(rev-31): add EpisodeList component with table header, rows, empty state"
```

---

### Task 3: EpisodesPageContent 확장 (작품 헤더 + 상태 필터 + 목록 연결)

**Files:**
- Modify: `src/features/works/ui/components/episodes-page-content.tsx`

**Step 1: 테스트 작성**

`src/features/works/ui/components/episodes-page-content.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { EpisodesPageContent } from "@/features/works/ui/components/episodes-page-content";
import type { Work } from "@/core/types/work";
import type { Episode } from "@/core/types/episode";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

// Mock server actions
vi.mock("@/features/works/actions", () => ({
  createEpisodeAction: vi.fn(),
  deleteEpisodeAction: vi.fn(),
  reorderEpisodesAction: vi.fn(),
}));

const mockWork: Work = {
  id: "w1", userId: "u1", title: "그림자 검의 전설",
  genre: "hunter", platform: "kakaopage", status: "active",
  settings: {}, createdAt: "2026-02-27T00:00:00Z", updatedAt: "2026-02-27T00:00:00Z",
};

const mockEpisodes: Episode[] = [
  {
    id: "e1", workId: "w1", episodeNumber: 2, episodeType: "main",
    title: "거짓된 동맹", contentJson: null, contentText: null,
    charCount: 6102, charCountWithSpaces: 6800, status: "published",
    writingTimeSeconds: 0, version: 1, lastSnapshotAt: null,
    createdAt: "2026-02-26T00:00:00Z", updatedAt: "2026-02-26T18:00:00Z",
  },
];

describe("EpisodesPageContent", () => {
  it("renders work title", () => {
    render(<EpisodesPageContent work={mockWork} initialEpisodes={mockEpisodes} />);
    expect(screen.getByText("그림자 검의 전설")).toBeInTheDocument();
  });

  it("renders back to works button", () => {
    render(<EpisodesPageContent work={mockWork} initialEpisodes={mockEpisodes} />);
    expect(screen.getByText("작품 목록")).toBeInTheDocument();
  });

  it("renders episode status filter counts", () => {
    render(<EpisodesPageContent work={mockWork} initialEpisodes={mockEpisodes} />);
    expect(screen.getByText("발행 완료")).toBeInTheDocument();
  });

  it("renders new episode button", () => {
    render(<EpisodesPageContent work={mockWork} initialEpisodes={mockEpisodes} />);
    expect(screen.getByText("새 회차")).toBeInTheDocument();
  });
});
```

**Step 2: Run test, verify fail**

Run: `pnpm test src/features/works/ui/components/episodes-page-content.test.tsx`
Expected: FAIL (current implementation is skeleton)

**Step 3: EpisodesPageContent 전체 구현**

`src/features/works/ui/components/episodes-page-content.tsx`:

```tsx
"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Plus } from "lucide-react";
import type { Work } from "@/core/types/work";
import type { Episode, EpisodeStatus } from "@/core/types/episode";
import { Badge } from "@/core/ui/badge";
import { Button } from "@/core/ui/button";
import { getGenreDisplay, WORK_STATUS_DISPLAY, PLATFORM_OPTIONS, EPISODE_STATUS_DISPLAY } from "@/features/works/ui/constants";
import { EpisodeList } from "@/features/works/ui/components/episode-list";
import { CreateEpisodeModal } from "@/features/works/ui/components/create-episode-modal";
import { DeleteEpisodeModal } from "@/features/works/ui/components/delete-episode-modal";
import {
  createEpisodeAction,
  deleteEpisodeAction,
  reorderEpisodesAction,
} from "@/features/works/actions";

interface EpisodesPageContentProps {
  work: Work;
  initialEpisodes: Episode[];
}

const EPISODE_STATUS_KEYS: EpisodeStatus[] = ["draft", "reviewing", "proofread", "ready", "published"];

export function EpisodesPageContent({ work, initialEpisodes }: EpisodesPageContentProps) {
  const router = useRouter();
  const [episodes, setEpisodes] = useState(initialEpisodes);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const genre = getGenreDisplay(work.genre);
  const status = WORK_STATUS_DISPLAY[work.status];
  const platform = PLATFORM_OPTIONS.find((p) => p.value === work.platform);
  const totalChars = episodes.reduce((sum, ep) => sum + ep.charCount, 0);

  // --- Handlers ---

  const handleCreateEpisode = useCallback(
    async (title: string) => {
      const nextNumber =
        episodes.length > 0
          ? Math.max(...episodes.map((ep) => ep.episodeNumber)) + 1
          : 1;

      const result = await createEpisodeAction({
        workId: work.id,
        episodeNumber: nextNumber,
        episodeType: "main",
        title: title || undefined,
      });

      if (result.success) {
        setEpisodes((prev) => [result.data.episode, ...prev]);
        setShowCreateModal(false);
      }

      return result;
    },
    [work.id, episodes],
  );

  const handleDeleteEpisode = useCallback(
    async (episodeId: string) => {
      const result = await deleteEpisodeAction({
        workId: work.id,
        episodeId,
      });

      if (result.success) {
        setEpisodes((prev) => prev.filter((ep) => ep.id !== episodeId));
        setDeleteTargetId(null);
      }

      return result;
    },
    [work.id],
  );

  const handleMoveEpisode = useCallback(
    async (index: number, direction: -1 | 1) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= episodes.length) return;

      const newEpisodes = [...episodes];
      [newEpisodes[index], newEpisodes[targetIndex]] = [
        newEpisodes[targetIndex],
        newEpisodes[index],
      ];

      // Optimistic update
      setEpisodes(newEpisodes);

      const result = await reorderEpisodesAction({
        workId: work.id,
        episodeIds: newEpisodes.map((ep) => ep.id),
      });

      if (result.success) {
        setEpisodes(result.data.episodes);
      } else {
        // Revert on failure
        setEpisodes(episodes);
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
  const statusCounts = EPISODE_STATUS_KEYS.reduce(
    (acc, key) => {
      acc[key] = episodes.filter((ep) => ep.status === key).length;
      return acc;
    },
    {} as Record<EpisodeStatus, number>,
  );

  return (
    <main className="flex-1 p-7">
      {/* Back button (rendered in Header area via portal or inline) */}
      <button
        onClick={() => router.push("/works")}
        className="mb-4 flex items-center gap-1 text-sm text-ink-muted transition-colors hover:text-coral"
      >
        <ChevronLeft size={16} />
        작품 목록
      </button>

      {/* Work info header */}
      <div className="mb-6">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <Badge variant={genre.variant}>{genre.label}</Badge>
          {platform && platform.value !== "none" && (
            <Badge variant="muted">{platform.label}</Badge>
          )}
          <Badge variant={status.variant}>{status.label}</Badge>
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
            return (
              <span
                key={key}
                className="rounded-md bg-bg-alt px-3 py-1 text-xs text-ink-muted"
              >
                {display.label}{" "}
                <span className="font-mono font-semibold" style={{ color: `var(--${display.variant === "muted" ? "ink-muted" : display.variant})` }}>
                  {statusCounts[key]}
                </span>
              </span>
            );
          })}
        </div>

        <Button variant="coral" size="sm" onClick={() => setShowCreateModal(true)} className="gap-1.5">
          <Plus size={14} />
          새 회차
        </Button>
      </div>

      {/* Episode list */}
      <EpisodeList
        episodes={episodes}
        onMoveUp={(index) => handleMoveEpisode(index, -1)}
        onMoveDown={(index) => handleMoveEpisode(index, 1)}
        onDelete={(episodeId) => setDeleteTargetId(episodeId)}
        onEpisodeClick={handleEpisodeClick}
      />

      {/* Create modal */}
      <CreateEpisodeModal
        open={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateEpisode}
        nextEpisodeNumber={
          episodes.length > 0
            ? Math.max(...episodes.map((ep) => ep.episodeNumber)) + 1
            : 1
        }
      />

      {/* Delete modal */}
      <DeleteEpisodeModal
        open={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={() => deleteTargetId && handleDeleteEpisode(deleteTargetId)}
      />
    </main>
  );
}
```

**Step 4: Run test, verify pass**

Run: `pnpm test src/features/works/ui/components/episodes-page-content.test.tsx`
Expected: PASS (일부 하위 컴포넌트가 아직 없으면 mock 처리)

**Step 5: Commit**

```bash
git add src/features/works/ui/components/episodes-page-content.tsx src/features/works/ui/components/episodes-page-content.test.tsx
git commit -m "feat(rev-31): expand EpisodesPageContent — work header, status filters, action bar"
```

---

### Task 4: 회차 생성 모달 (CreateEpisodeModal)

**Files:**
- Create: `src/features/works/ui/components/create-episode-modal.tsx`
- Create: `src/features/works/ui/components/create-episode-modal.test.tsx`

**Step 1: 테스트 작성**

`src/features/works/ui/components/create-episode-modal.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreateEpisodeModal } from "@/features/works/ui/components/create-episode-modal";

describe("CreateEpisodeModal", () => {
  it("renders episode number badge", () => {
    render(
      <CreateEpisodeModal open onClose={() => {}} onSubmit={async () => ({ success: true, data: {} as any })} nextEpisodeNumber={248} />,
    );
    expect(screen.getByText("248화")).toBeInTheDocument();
  });

  it("renders title input", () => {
    render(
      <CreateEpisodeModal open onClose={() => {}} onSubmit={async () => ({ success: true, data: {} as any })} nextEpisodeNumber={1} />,
    );
    expect(screen.getByText("새 회차")).toBeInTheDocument();
  });

  it("calls onClose when cancel button clicked", async () => {
    const onClose = vi.fn();
    render(
      <CreateEpisodeModal open onClose={onClose} onSubmit={async () => ({ success: true, data: {} as any })} nextEpisodeNumber={1} />,
    );
    await userEvent.click(screen.getByText("취소"));
    expect(onClose).toHaveBeenCalled();
  });
});
```

**Step 2: Run test, verify fail**

Run: `pnpm test src/features/works/ui/components/create-episode-modal.test.tsx`
Expected: FAIL

**Step 3: CreateEpisodeModal 구현**

`src/features/works/ui/components/create-episode-modal.tsx`:

```tsx
"use client";

import { useState, useCallback } from "react";
import { X } from "lucide-react";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { FloatingInput } from "@/core/ui/floating-input";

interface CreateEpisodeModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (title: string) => Promise<{ success: boolean }>;
  nextEpisodeNumber: number;
}

export function CreateEpisodeModal({
  open,
  onClose,
  onSubmit,
  nextEpisodeNumber,
}: CreateEpisodeModalProps) {
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = useCallback(async () => {
    setSubmitting(true);
    await onSubmit(title.trim());
    setSubmitting(false);
    setTitle("");
  }, [title, onSubmit]);

  const handleClose = useCallback(() => {
    if (submitting) return;
    onClose();
    setTitle("");
  }, [submitting, onClose]);

  return (
    <Modal open={open} onClose={handleClose} maxWidth="sm">
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-5">
        <h2 className="text-lg font-bold">새 회차</h2>
        <button
          onClick={handleClose}
          aria-label="닫기"
          className="rounded-md p-1 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-6">
        {/* Episode number badge */}
        <div className="mb-2">
          <span className="rounded-md bg-coral-light px-2 py-0.5 font-mono text-xs font-semibold text-coral">
            {nextEpisodeNumber}화
          </span>
        </div>

        {/* Title input */}
        <div className="mb-5">
          <FloatingInput
            label="회차 제목"
            value={title}
            onChange={setTitle}
            placeholder="비워두면 회차 번호로 저장됩니다"
          />
        </div>

        {/* Buttons */}
        <div className="flex gap-2.5">
          <Button
            variant="outline"
            onClick={handleClose}
            className="flex-1"
          >
            취소
          </Button>
          <Button
            variant="coral"
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-[2]"
          >
            {submitting ? "만드는 중..." : "만들고 에디터 열기"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
```

**Step 4: Run test, verify pass**

Run: `pnpm test src/features/works/ui/components/create-episode-modal.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/features/works/ui/components/create-episode-modal.tsx src/features/works/ui/components/create-episode-modal.test.tsx
git commit -m "feat(rev-31): add CreateEpisodeModal — title input, episode number badge"
```

---

### Task 5: 회차 삭제 확인 모달 (DeleteEpisodeModal)

**Files:**
- Create: `src/features/works/ui/components/delete-episode-modal.tsx`
- Create: `src/features/works/ui/components/delete-episode-modal.test.tsx`

**Step 1: 테스트 작성**

`src/features/works/ui/components/delete-episode-modal.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeleteEpisodeModal } from "@/features/works/ui/components/delete-episode-modal";

describe("DeleteEpisodeModal", () => {
  it("renders confirmation text", () => {
    render(<DeleteEpisodeModal open onClose={() => {}} onConfirm={() => {}} />);
    expect(screen.getByText("회차를 삭제할까요?")).toBeInTheDocument();
  });

  it("renders warning about irreversibility", () => {
    render(<DeleteEpisodeModal open onClose={() => {}} onConfirm={() => {}} />);
    expect(screen.getByText(/삭제된 회차는 복구할 수 없어요/)).toBeInTheDocument();
  });

  it("calls onConfirm when delete button clicked", async () => {
    const onConfirm = vi.fn();
    render(<DeleteEpisodeModal open onClose={() => {}} onConfirm={onConfirm} />);
    await userEvent.click(screen.getByText("삭제"));
    expect(onConfirm).toHaveBeenCalled();
  });

  it("calls onClose when cancel button clicked", async () => {
    const onClose = vi.fn();
    render(<DeleteEpisodeModal open onClose={onClose} onConfirm={() => {}} />);
    await userEvent.click(screen.getByText("취소"));
    expect(onClose).toHaveBeenCalled();
  });
});
```

**Step 2: Run test, verify fail**

Run: `pnpm test src/features/works/ui/components/delete-episode-modal.test.tsx`
Expected: FAIL

**Step 3: DeleteEpisodeModal 구현**

`src/features/works/ui/components/delete-episode-modal.tsx`:

```tsx
"use client";

import { Trash2 } from "lucide-react";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";

interface DeleteEpisodeModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteEpisodeModal({ open, onClose, onConfirm }: DeleteEpisodeModalProps) {
  return (
    <Modal open={open} onClose={onClose} maxWidth="sm">
      <div className="p-6 text-center">
        {/* Icon */}
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-error/5 text-error">
          <Trash2 size={20} />
        </div>

        <h3 className="mb-2 text-base font-bold">회차를 삭제할까요?</h3>
        <p className="mb-5 text-sm leading-relaxed text-ink-muted">
          삭제된 회차는 복구할 수 없어요.
          <br />
          원고 내용도 함께 삭제됩니다.
        </p>

        <div className="flex gap-2.5">
          <Button variant="outline" onClick={onClose} className="flex-1">
            취소
          </Button>
          <Button
            variant="coral"
            onClick={onConfirm}
            className="flex-1 bg-error hover:bg-error/90"
          >
            삭제
          </Button>
        </div>
      </div>
    </Modal>
  );
}
```

**Step 4: Run test, verify pass**

Run: `pnpm test src/features/works/ui/components/delete-episode-modal.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/features/works/ui/components/delete-episode-modal.tsx src/features/works/ui/components/delete-episode-modal.test.tsx
git commit -m "feat(rev-31): add DeleteEpisodeModal — confirmation dialog with warning"
```

---

### Task 6: 에디터 placeholder 라우트 + 최종 통합

**Files:**
- Create: `src/app/(auth)/editor/[workId]/[episodeId]/page.tsx` (placeholder)
- Run: Full verification

**Step 1: 에디터 placeholder 페이지**

`src/app/(auth)/editor/[workId]/[episodeId]/page.tsx`:

```tsx
import Link from "next/link";

export const metadata = {
  title: "에디터 — Revis",
};

export default async function EditorPage({
  params,
}: {
  params: Promise<{ workId: string; episodeId: string }>;
}) {
  const { workId } = await params;

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <p className="text-lg font-semibold text-ink">에디터 (준비 중)</p>
      <p className="text-sm text-ink-muted">Tiptap 에디터는 다음 이슈에서 구현됩니다.</p>
      <Link
        href={`/works/${workId}`}
        className="text-sm text-coral transition-colors hover:text-coral-dark"
      >
        회차 목록으로 돌아가기
      </Link>
    </main>
  );
}
```

**Step 2: 전체 검증**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: ALL PASS

**Step 3: 수동 확인 (dev server)**

Run: `pnpm dev` → `localhost:3000/works` → 작품 클릭 → `/works/[workId]`

확인 사항:
- [ ] "작품 목록" 뒤로 가기 버튼 동작
- [ ] 작품 정보 헤더 (장르/플랫폼/상태 뱃지, 제목, 회차 수, 총 글자 수)
- [ ] 상태 필터 칩 (5개 상태 + 카운트)
- [ ] "새 회차" 버튼 → 모달 오픈
- [ ] 모달에서 제목 입력 + "만들고 에디터 열기" → 목록에 회차 추가
- [ ] 회차 행: 번호, 제목, 글자 수, 상태 뱃지, 수정일
- [ ] Up/Down 버튼으로 순서 변경 (첫 번째/마지막 항목은 해당 버튼 비활성화)
- [ ] 삭제 버튼 → 확인 모달 → 삭제 확인 → 목록에서 제거
- [ ] 회차 제목 클릭 → `/editor/[workId]/[episodeId]` (placeholder 페이지)
- [ ] 빈 상태("아직 회차가 없어요") 표시
- [ ] 반응형: 모바일에서 정상 렌더링

**Step 4: Commit**

```bash
git add src/app/(auth)/editor/
git commit -m "feat(rev-31): add editor placeholder route, complete episodes management UI"
```

---

## Acceptance Criteria

- [ ] `/works/[workId]` 페이지에서 회차 목록을 테이블 형태로 표시
- [ ] 테이블 헤더: 회차, 제목, 글자 수, 상태, 수정일
- [ ] 회차 행: 번호(mono), 제목(클릭 가능), 글자 수(mono), 상태 뱃지, 수정일, 액션 버튼
- [ ] 상태 필터 칩: 5개 상태별 카운트 표시
- [ ] 새 회차 생성: 모달(제목 입력) → 서버 생성 → 목록에 추가
- [ ] 회차 삭제: 확인 모달 → 서버 삭제 → 목록에서 제거
- [ ] 회차 순서 변경: Up/Down 버튼 → optimistic update → 서버 reorder
- [ ] 회차 클릭 → 에디터 라우트로 이동 (placeholder)
- [ ] 빈 상태 표시
- [ ] "작품 목록" 뒤로 가기 동작
- [ ] 모든 색상이 CSS 변수/Tailwind 토큰 사용
- [ ] `pnpm typecheck && pnpm lint && pnpm test` 통과
- [ ] 접근성: aria-label (액션 버튼), keyboard nav (회차 제목), focus ring

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-02-28 | 순서 변경은 Up/Down 버튼 (드래그 아님) | MVP 복잡도 축소. 드래그는 Phase 2에서 `@dnd-kit` 도입 검토 |
| 2026-02-28 | Optimistic update + revert on failure | UX 반응성 확보. 실패 시 이전 상태로 복원 |
| 2026-02-28 | 에디터 라우트는 `/editor/[workId]/[episodeId]` | 에디터는 작품+회차 컨텍스트가 필요. 별도 이슈에서 구현 |
| 2026-02-28 | 상태 필터 칩은 표시만 (클릭 필터링 없음) | MVP 범위 축소. 필터링은 Phase 2 |
| 2026-02-28 | 회차 상태 변경 UI 제외 | 상태 전이는 에디터 워크플로우와 연동. 별도 이슈 |

## Risks & Open Questions

- [ ] `reorderEpisodesAction`이 전체 회차 ID 배열을 요구 → UI에서 모든 회차를 보내야 함
- [ ] optimistic reorder 후 서버 응답의 `episodes` 순서가 UI와 다를 수 있음 → 서버 응답으로 교체
- [ ] Next.js 16에서 `params`가 `Promise` → `await params` 패턴 확인 (Context7)
- [ ] `EpisodeList` 컴포넌트의 행이 많아지면 가상 스크롤 필요 → Phase 2
- [ ] CreateEpisodeModal에서 "만들고 에디터 열기" 버튼은 생성 후 에디터로 navigate → 에디터가 placeholder여서 일단은 목록에 추가만

## Rollback Plan

- git revert로 모든 FE 코드 복구 가능
- 백엔드 변경 없음
- DB 마이그레이션 추가 없음
