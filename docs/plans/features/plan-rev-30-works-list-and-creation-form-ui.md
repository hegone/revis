# REV-30 작품 목록 & 생성 폼 UI 실행 계획

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Status:** In Progress
**Author:** Agent
**Created:** 2026-02-28
**Last Updated:** 2026-02-28
**Linear:** REV-30
**Parent:** REV-3
**Design Reference:** `docs/design/revis-works.jsx`
**Related Spec:** `docs/ARCHITECTURE.md`, `docs/DESIGN.md`, `docs/GOLDEN_PRINCIPLES.md`

## Goal

작품 목록 페이지(카드 그리드 + 상태/장르/플랫폼 뱃지)와 작품 생성 폼(제목, 장르 선택, 플랫폼 선택)을 구현한다. 선행 인프라(globals.css, core UI 컴포넌트, 레이아웃 셸)도 본 이슈에서 구축한다.

**Architecture:** `src/app/(auth)/works/page.tsx` Server Component → 서비스 레이어로 데이터 조회 → Client Component로 전달. 뮤테이션(작품 생성)은 Client Component → Server Action(`createWorkAction`).

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 3, lucide-react, Vitest + RTL

---

## Context

- 백엔드 완료: `features/works/actions.ts`에 `listWorksAction`, `createWorkAction` 등 11개 Server Action 존재
- `core/types/work.ts`에 `Work`, `CreateWorkInput`, `WorkPlatform`, `WorkStatus` 타입/스키마 존재
- `core/ui/button.tsx`만 존재. Badge, Modal, ChipGroup 등 없음
- `globals.css` 없음 (CSS 변수 미정의)
- `src/app/(auth)/` 라우트 그룹 없음
- `features/auth/ui/components/floating-input.tsx` 존재 (core로 승격 필요)
- Tailwind config(`tailwind.config.ts`)는 CSS 변수 참조로 설정 완료

## Non-Goals

- 회차 목록/관리 UI (REV-31)
- 에디터 페이지 구현
- 다크 모드, i18n
- 실시간 데이터 갱신 (SWR/React Query)
- Storybook 스토리 (Phase 2)

---

## Steps

### Task 1: 디자인 인프라 (globals.css + 폰트 + lucide-react)

**Files:**
- Create: `src/app/globals.css`
- Modify: `src/app/layout.tsx` (or create if not exists)
- Modify: `package.json` (lucide-react 추가)

**Step 1: lucide-react 설치**

Run: `pnpm add -E lucide-react`
Expected: `lucide-react` added to `package.json` with exact version

**Step 2: globals.css 생성**

`src/app/globals.css`:

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    /* Core */
    --ink: #1E293B;
    --ink-light: #475569;
    --ink-muted: #94A3B8;
    --coral: #F0625E;
    --coral-dark: #D94A47;
    --coral-light: #FEF1F0;

    /* Backgrounds */
    --bg: #FAFAF7;
    --bg-alt: #F3F2EE;
    --surface: #FFFFFF;
    --border: #E8E6E1;
    --border-light: #F0EEEA;

    /* Semantic */
    --error: #DC2626;
    --warning: #F59E0B;
    --success: #10B981;
    --info: #3B82F6;
    --purple: #8B5CF6;

    /* Genre-specific (not in base tokens, UI-only) */
    --genre-romance: #EC4899;
    --genre-martial: #B45309;

    /* Radii */
    --radius-sm: 6px;
    --radius-md: 10px;
    --radius-lg: 14px;
    --radius-xl: 18px;

    /* Shadows */
    --shadow-sm: 0 1px 4px rgba(30, 41, 59, 0.06);
    --shadow-md: 0 6px 24px rgba(30, 41, 59, 0.06);
    --shadow-lg: 0 12px 40px rgba(30, 41, 59, 0.06);

    /* Spacing */
    --space-1: 4px;
    --space-2: 8px;
    --space-3: 12px;
    --space-4: 16px;
    --space-5: 24px;
    --space-6: 32px;
    --space-7: 48px;
    --space-8: 64px;
  }
}

@layer base {
  body {
    @apply bg-background text-foreground font-sans antialiased;
  }

  ::selection {
    background: rgba(240, 98, 94, 0.15);
  }
}
```

**Step 3: Root layout에서 globals.css import + next/font 설정**

`src/app/layout.tsx`를 생성하거나 수정. Next.js 16의 `next/font`로 4개 폰트를 설정하고 CSS 변수로 연결. Context7 MCP로 Next.js 16 `next/font` API를 확인할 것.

```tsx
import "@/app/globals.css";
import { Noto_Sans_KR, Libre_Bodoni, JetBrains_Mono } from "next/font/google";

const notoSansKr = Noto_Sans_KR({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-noto-sans-kr",
  display: "swap",
});

const libreBodoni = Libre_Bodoni({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-libre-bodoni",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="ko"
      className={`${notoSansKr.variable} ${libreBodoni.variable} ${jetbrainsMono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
```

> Note: `Noto_Serif_KR`는 마케팅 페이지에서 사용. Works UI에서는 불필요하므로 추후 마케팅 라우트 그룹에서 추가.

**Step 4: typecheck 확인**

Run: `pnpm typecheck`
Expected: PASS

**Step 5: Commit**

```bash
git add src/app/globals.css src/app/layout.tsx package.json pnpm-lock.yaml
git commit -m "feat(rev-30): add design tokens globals.css, font setup, lucide-react"
```

---

### Task 2: Core UI 컴포넌트 (Badge, Modal, ChipGroup, EmptyState, FloatingInput)

**Files:**
- Create: `src/core/ui/badge.tsx`
- Create: `src/core/ui/modal.tsx`
- Create: `src/core/ui/chip-group.tsx`
- Create: `src/core/ui/empty-state.tsx`
- Move: `src/features/auth/ui/components/floating-input.tsx` → `src/core/ui/floating-input.tsx`
- Modify: auth 코드에서 import 경로 업데이트

**Step 1: Badge 컴포넌트 테스트 작성**

`src/core/ui/badge.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { Badge } from "@/core/ui/badge";

describe("Badge", () => {
  it("renders children text", () => {
    render(<Badge>판타지</Badge>);
    expect(screen.getByText("판타지")).toBeInTheDocument();
  });

  it("applies variant classes", () => {
    render(<Badge variant="success">완료</Badge>);
    const badge = screen.getByText("완료");
    expect(badge).toHaveClass("bg-success/10");
  });
});
```

**Step 2: Run test, verify fail**

Run: `pnpm test src/core/ui/badge.test.tsx`
Expected: FAIL (module not found)

**Step 3: Badge 구현**

`src/core/ui/badge.tsx`:

```tsx
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/core/utils/cn";

const badgeVariants = cva(
  "inline-flex items-center gap-1 whitespace-nowrap rounded-sm px-2 py-0.5 text-xs font-semibold",
  {
    variants: {
      variant: {
        default: "bg-bg-alt text-ink-muted",
        coral: "bg-coral-light text-coral",
        success: "bg-success/10 text-success",
        warning: "bg-warning/10 text-warning",
        error: "bg-error/10 text-error",
        info: "bg-info/10 text-info",
        purple: "bg-purple/10 text-purple",
        muted: "bg-bg-alt text-ink-muted",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant, className }))} {...props} />;
}
```

**Step 4: Run test, verify pass**

Run: `pnpm test src/core/ui/badge.test.tsx`
Expected: PASS

**Step 5: Modal 컴포넌트 테스트 작성**

`src/core/ui/modal.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "@/core/ui/modal";

describe("Modal", () => {
  it("renders children when open", () => {
    render(
      <Modal open onClose={() => {}}>
        <p>모달 내용</p>
      </Modal>,
    );
    expect(screen.getByText("모달 내용")).toBeInTheDocument();
  });

  it("does not render when closed", () => {
    render(
      <Modal open={false} onClose={() => {}}>
        <p>모달 내용</p>
      </Modal>,
    );
    expect(screen.queryByText("모달 내용")).not.toBeInTheDocument();
  });

  it("calls onClose when backdrop is clicked", async () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose}>
        <p>모달 내용</p>
      </Modal>,
    );
    await userEvent.click(screen.getByTestId("modal-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
```

**Step 6: Run test, verify fail**

Run: `pnpm test src/core/ui/modal.test.tsx`
Expected: FAIL

**Step 7: Modal 구현**

`src/core/ui/modal.tsx`:

```tsx
"use client";

import { useEffect, useCallback, useRef } from "react";
import { cn } from "@/core/utils/cn";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg";
  className?: string;
}

const MAX_WIDTH_MAP = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
} as const;

export function Modal({ open, onClose, children, maxWidth = "md", className }: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    },
    [onClose],
  );

  useEffect(() => {
    if (!open) return;
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, handleKeyDown]);

  if (!open) return null;

  return (
    <div
      data-testid="modal-backdrop"
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/15 animate-in fade-in duration-200"
      onClick={(event) => {
        if (event.target === overlayRef.current) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "w-full rounded-lg bg-surface shadow-lg animate-in slide-in-from-bottom-4 duration-300",
          MAX_WIDTH_MAP[maxWidth],
          className,
        )}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
```

> Note: `animate-in`, `fade-in`, `slide-in-from-bottom-4` — Tailwind CSS animate plugin이 없으면 CSS keyframe으로 대체. 구현 시 확인할 것.

**Step 8: Run test, verify pass**

Run: `pnpm test src/core/ui/modal.test.tsx`
Expected: PASS

**Step 9: ChipGroup 구현**

`src/core/ui/chip-group.tsx`:

```tsx
"use client";

import { cn } from "@/core/utils/cn";

interface ChipOption {
  value: string;
  label: string;
  color?: string;
  dotColor?: string;
}

interface ChipGroupProps {
  options: ChipOption[];
  value: string;
  onChange: (value: string) => void;
  columns?: number;
  className?: string;
}

export function ChipGroup({ options, value, onChange, columns = 4, className }: ChipGroupProps) {
  return (
    <div
      className={cn("grid gap-2", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md border px-2 py-2.5 text-sm font-normal transition-all",
              selected
                ? "border-coral bg-coral-light font-semibold text-coral"
                : "border-border bg-surface text-ink-light hover:bg-bg-alt",
            )}
          >
            {option.dotColor && (
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: option.dotColor }}
              />
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
```

**Step 10: EmptyState 구현**

`src/core/ui/empty-state.tsx`:

```tsx
import { cn } from "@/core/utils/cn";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center py-16 text-center", className)}>
      {icon && <div className="mb-3 text-ink-muted opacity-40">{icon}</div>}
      <p className="mb-1.5 text-sm font-medium text-ink-light">{title}</p>
      <p className="text-sm font-light leading-relaxed text-ink-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
```

**Step 11: FloatingInput 승격**

- `src/features/auth/ui/components/floating-input.tsx` → `src/core/ui/floating-input.tsx`로 이동
- auth에서의 import 경로를 `@/core/ui/floating-input`으로 업데이트
- 컴포넌트 내용은 기존 로직을 Tailwind 클래스로 전환 (인라인 스타일 제거)

**Step 12: typecheck + lint + test**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: PASS

**Step 13: Commit**

```bash
git add src/core/ui/
git commit -m "feat(rev-30): add core UI components — Badge, Modal, ChipGroup, EmptyState, FloatingInput"
```

---

### Task 3: 레이아웃 셸 (AppShell + Sidebar + Header + (auth) layout)

**Files:**
- Create: `src/core/ui/layout/sidebar.tsx`
- Create: `src/core/ui/layout/header.tsx`
- Create: `src/core/ui/layout/app-shell.tsx`
- Create: `src/app/(auth)/layout.tsx`

**Step 1: Sidebar 컴포넌트**

`src/core/ui/layout/sidebar.tsx`:

```tsx
"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Home, BookOpen, PenTool, Layers, AlertTriangle,
  Bookmark, Network, Calendar, BarChart3, Settings, Lock,
} from "lucide-react";
import { cn } from "@/core/utils/cn";

const NAV_ITEMS = [
  { href: "/dashboard", label: "대시보드", icon: Home },
  { href: "/works", label: "내 작품", icon: BookOpen },
  { href: "/editor", label: "에디터", icon: PenTool, disabled: true },
  { href: "/codex", label: "코덱스", icon: Layers, disabled: true },
  { href: "/contradictions", label: "모순 리포트", icon: AlertTriangle, disabled: true },
  { href: "/foreshadowing", label: "복선 트래커", icon: Bookmark, disabled: true },
  { href: "/relations", label: "관계도", icon: Network, disabled: true },
  { href: "/calendar", label: "연재 캘린더", icon: Calendar, disabled: true },
  { href: "/stats", label: "집필 통계", icon: BarChart3, disabled: true },
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-screen w-[230px] min-w-[230px] flex-col border-r border-border-light bg-surface p-5 md:flex">
      {/* Brand */}
      <Link href="/works" className="mb-7 flex items-center gap-2.5 px-3.5">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-ink font-display text-sm font-bold text-white">
          R
        </div>
        <span className="font-display text-lg font-semibold text-ink">Revis</span>
      </Link>

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-0.5">
        {NAV_ITEMS.map((item) => {
          const active = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.disabled ? "#" : item.href}
              aria-disabled={item.disabled}
              className={cn(
                "flex items-center gap-2.5 rounded-md px-3.5 py-2 text-sm transition-colors",
                active
                  ? "bg-coral-light font-semibold text-coral"
                  : "text-ink-muted hover:bg-bg-alt hover:text-ink-light",
                item.disabled && "pointer-events-none opacity-40",
              )}
            >
              <Icon size={20} className={active ? "stroke-coral" : ""} />
              <span>{item.label}</span>
              {item.disabled && <Lock size={12} className="ml-auto" />}
            </Link>
          );
        })}
      </nav>

      {/* Settings */}
      <Link
        href="/settings"
        className="flex items-center gap-2.5 rounded-md px-3.5 py-2 text-sm text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
      >
        <Settings size={20} />
        <span>설정</span>
      </Link>

      {/* Plan info */}
      <div className="mx-1.5 mt-3 rounded-md border border-coral/10 bg-coral-light p-3">
        <p className="text-xs font-semibold text-coral">Free 플랜</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          1작품 제한 · Pro로 업그레이드
        </p>
      </div>
    </aside>
  );
}
```

**Step 2: Header 컴포넌트**

`src/core/ui/layout/header.tsx`:

```tsx
"use client";

import { Search, Bell } from "lucide-react";

export function Header() {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border-light bg-surface px-8 py-3.5">
      {/* Search (placeholder) */}
      <div className="flex items-center gap-2 rounded-md bg-bg-alt px-3.5 py-1.5 text-sm text-ink-muted" style={{ width: 260 }}>
        <Search size={16} />
        <span>검색...</span>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-4">
        <button className="relative text-ink-muted" aria-label="알림">
          <Bell size={18} />
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-surface bg-coral" />
        </button>
        <div className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md bg-ink text-sm font-semibold text-white">
          작
        </div>
      </div>
    </header>
  );
}
```

**Step 3: AppShell 컴포넌트**

`src/core/ui/layout/app-shell.tsx`:

```tsx
import { Sidebar } from "@/core/ui/layout/sidebar";
import { Header } from "@/core/ui/layout/header";

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen bg-background font-sans">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        {children}
      </div>
    </div>
  );
}
```

**Step 4: (auth) route group layout**

`src/app/(auth)/layout.tsx`:

```tsx
import { redirect } from "next/navigation";
import { requireAuth } from "@/core/auth/auth-session";
import { AppShell } from "@/core/ui/layout/app-shell";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  try {
    await requireAuth();
  } catch {
    redirect("/login");
  }

  return <AppShell>{children}</AppShell>;
}
```

**Step 5: typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 6: Commit**

```bash
git add src/core/ui/layout/ src/app/(auth)/layout.tsx
git commit -m "feat(rev-30): add AppShell layout — Sidebar, Header, (auth) route group"
```

---

### Task 4: 작품 도메인 UI 상수

**Files:**
- Create: `src/features/works/ui/constants.ts`

**Step 1: 상수 정의**

`src/features/works/ui/constants.ts`:

```tsx
import type { WorkPlatform, WorkStatus } from "@/core/types/work";
import type { EpisodeStatus } from "@/core/types/episode";

/**
 * Genre presets for the work creation form.
 * Backend stores genre as a free-form string; these are the UI-provided options.
 */
export const GENRE_PRESETS = [
  { value: "fantasy", label: "판타지", color: "var(--purple)", dotColor: "#8B5CF6" },
  { value: "hunter", label: "헌터물", color: "var(--coral)", dotColor: "#F0625E" },
  { value: "regression", label: "회귀물", color: "var(--info)", dotColor: "#3B82F6" },
  { value: "romance", label: "로맨스", color: "var(--genre-romance)", dotColor: "#EC4899" },
  { value: "academy", label: "아카데미", color: "var(--warning)", dotColor: "#F59E0B" },
  { value: "possession", label: "빙의/환생", color: "var(--success)", dotColor: "#10B981" },
  { value: "martial", label: "무협", color: "var(--genre-martial)", dotColor: "#B45309" },
  { value: "modern", label: "현대물", color: "var(--ink-light)", dotColor: "#475569" },
] as const;

/**
 * Platform options for work creation form.
 * The "none" option maps to null when sent to the backend.
 */
export const PLATFORM_OPTIONS: {
  value: WorkPlatform | "none";
  label: string;
}[] = [
  { value: "kakaopage", label: "카카오페이지" },
  { value: "munpia", label: "문피아" },
  { value: "novelpia", label: "노벨피아" },
  { value: "series", label: "네이버 시리즈" },
  { value: "ridi", label: "리디" },
  { value: "none", label: "미정" },
];

/**
 * Display metadata for work statuses.
 */
export const WORK_STATUS_DISPLAY: Record<
  WorkStatus,
  { label: string; variant: "success" | "warning" | "muted" | "info" }
> = {
  active: { label: "연재 중", variant: "success" },
  completed: { label: "완결", variant: "muted" },
  hiatus: { label: "휴재", variant: "warning" },
  archived: { label: "보관됨", variant: "muted" },
};

/**
 * Maps genre string to display metadata.
 * Falls back to default for unknown genres.
 */
export function getGenreDisplay(genre: string | null): {
  label: string;
  variant: "coral" | "success" | "warning" | "error" | "info" | "purple" | "muted" | "default";
} {
  if (!genre) return { label: "미지정", variant: "default" };
  const preset = GENRE_PRESETS.find((g) => g.value === genre);
  if (!preset) return { label: genre, variant: "default" };

  const GENRE_TO_BADGE_VARIANT: Record<string, "coral" | "success" | "warning" | "info" | "purple" | "muted"> = {
    fantasy: "purple",
    hunter: "coral",
    regression: "info",
    romance: "coral",
    academy: "warning",
    possession: "success",
    martial: "warning",
    modern: "muted",
  };

  return {
    label: preset.label,
    variant: GENRE_TO_BADGE_VARIANT[genre] ?? "default",
  };
}

/**
 * Display metadata for episode statuses.
 */
export const EPISODE_STATUS_DISPLAY: Record<
  EpisodeStatus,
  { label: string; variant: "muted" | "warning" | "purple" | "success" | "info" }
> = {
  draft: { label: "초안", variant: "muted" },
  reviewing: { label: "퇴고 중", variant: "warning" },
  proofread: { label: "교정 완료", variant: "purple" },
  ready: { label: "발행 준비", variant: "success" },
  published: { label: "발행 완료", variant: "info" },
};
```

**Step 2: typecheck**

Run: `pnpm typecheck`
Expected: PASS

**Step 3: Commit**

```bash
git add src/features/works/ui/constants.ts
git commit -m "feat(rev-30): add works domain UI constants — genre, platform, status display mappings"
```

---

### Task 5: 작품 목록 페이지 (Server Component + WorksGrid + WorkCard)

**Files:**
- Create: `src/app/(auth)/works/page.tsx` (Server Component)
- Create: `src/features/works/ui/components/works-page-content.tsx` (Client Component)
- Create: `src/features/works/ui/components/work-card.tsx` (Client Component)

**Step 1: WorkCard 테스트 작성**

`src/features/works/ui/components/work-card.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import { WorkCard } from "@/features/works/ui/components/work-card";
import type { Work } from "@/core/types/work";

const mockWork: Work = {
  id: "w1",
  userId: "u1",
  title: "그림자 검의 전설",
  genre: "hunter",
  platform: "kakaopage",
  status: "active",
  settings: {},
  createdAt: "2026-02-27T00:00:00Z",
  updatedAt: "2026-02-27T00:00:00Z",
};

describe("WorkCard", () => {
  it("renders work title", () => {
    render(<WorkCard work={mockWork} episodeCount={247} charCount={1482000} onClick={() => {}} />);
    expect(screen.getByText("그림자 검의 전설")).toBeInTheDocument();
  });

  it("displays genre badge", () => {
    render(<WorkCard work={mockWork} episodeCount={247} charCount={1482000} onClick={() => {}} />);
    expect(screen.getByText("헌터물")).toBeInTheDocument();
  });

  it("displays episode count", () => {
    render(<WorkCard work={mockWork} episodeCount={247} charCount={1482000} onClick={() => {}} />);
    expect(screen.getByText("247")).toBeInTheDocument();
  });

  it("calls onClick when clicked", async () => {
    const onClick = vi.fn();
    const { container } = render(
      <WorkCard work={mockWork} episodeCount={247} charCount={1482000} onClick={onClick} />,
    );
    await import("@testing-library/user-event").then((m) => m.default.click(container.firstChild!));
    expect(onClick).toHaveBeenCalled();
  });
});
```

**Step 2: Run test, verify fail**

Run: `pnpm test src/features/works/ui/components/work-card.test.tsx`
Expected: FAIL

**Step 3: WorkCard 구현**

`src/features/works/ui/components/work-card.tsx`:

```tsx
"use client";

import { BookOpen, Clock } from "lucide-react";
import type { Work } from "@/core/types/work";
import { Badge } from "@/core/ui/badge";
import { getGenreDisplay, WORK_STATUS_DISPLAY, PLATFORM_OPTIONS } from "@/features/works/ui/constants";

interface WorkCardProps {
  work: Work;
  episodeCount: number;
  charCount: number;
  onClick: () => void;
}

export function WorkCard({ work, episodeCount, charCount, onClick }: WorkCardProps) {
  const genre = getGenreDisplay(work.genre);
  const status = WORK_STATUS_DISPLAY[work.status];
  const platform = PLATFORM_OPTIONS.find((p) => p.value === work.platform);

  return (
    <article
      onClick={onClick}
      className="cursor-pointer rounded-lg border border-border-light bg-surface p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-border hover:shadow-md"
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") onClick();
      }}
    >
      {/* Top row: icon + status */}
      <div className="mb-3.5 flex items-start justify-between">
        <div className="flex h-[42px] w-[42px] items-center justify-center rounded-lg bg-ink-muted/10 text-ink-muted">
          <BookOpen size={20} />
        </div>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>

      {/* Title */}
      <h3 className="mb-1.5 text-base font-bold leading-snug text-ink">{work.title}</h3>

      {/* Tags */}
      <div className="mb-4 flex flex-wrap gap-1.5">
        <Badge variant={genre.variant}>{genre.label}</Badge>
        {platform && platform.value !== "none" && (
          <Badge variant="muted">{platform.label}</Badge>
        )}
      </div>

      {/* Footer stats */}
      <div className="flex items-center gap-4 border-t border-border-light pt-3.5">
        <div className="flex items-center gap-1">
          <span className="font-mono text-sm font-semibold text-ink">{episodeCount}</span>
          <span className="text-xs text-ink-muted">회차</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="font-mono text-sm font-semibold text-ink">
            {(charCount / 10000).toFixed(1)}
          </span>
          <span className="text-xs text-ink-muted">만 자</span>
        </div>
        <span className="ml-auto flex items-center gap-1 text-xs text-ink-muted">
          <Clock size={14} />
          {work.updatedAt.slice(0, 10)}
        </span>
      </div>
    </article>
  );
}
```

**Step 4: Run test, verify pass**

Run: `pnpm test src/features/works/ui/components/work-card.test.tsx`
Expected: PASS

**Step 5: WorksPageContent Client Component 구현**

`src/features/works/ui/components/works-page-content.tsx`:

```tsx
"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { FolderOpen, Lock } from "lucide-react";
import type { Work, UserPlan } from "@/core/types/work";
import { Button } from "@/core/ui/button";
import { EmptyState } from "@/core/ui/empty-state";
import { WorkCard } from "@/features/works/ui/components/work-card";
import { CreateWorkModal } from "@/features/works/ui/components/create-work-modal";
import { PlanLimitBanner } from "@/features/works/ui/components/plan-limit-banner";

interface WorksPageContentProps {
  works: Work[];
  userPlan: UserPlan;
}

export function WorksPageContent({ works: initialWorks, userPlan }: WorksPageContentProps) {
  const router = useRouter();
  const [works, setWorks] = useState(initialWorks);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const canCreate = userPlan === "free" ? works.length < 1 : true;

  const handleWorkCreated = useCallback((newWork: Work) => {
    setWorks((prev) => [newWork, ...prev]);
    setShowCreateModal(false);
  }, []);

  const handleWorkClick = useCallback(
    (workId: string) => {
      router.push(`/works/${workId}`);
    },
    [router],
  );

  return (
    <main className="flex-1 p-7">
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
              episodeCount={0}
              charCount={0}
              onClick={() => handleWorkClick(work.id)}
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
    </main>
  );
}
```

> Note: `episodeCount`와 `charCount`는 현재 `Work` 타입에 포함되지 않음. 서버에서 `episodes` 테이블 JOIN으로 가져오거나, MVP에서는 0으로 표시하고 Phase 2에서 `works` 테이블에 denormalized 컬럼 추가를 검토. 구현 시 결정할 것.

**Step 6: Works 페이지 Server Component**

`src/app/(auth)/works/page.tsx`:

```tsx
import { requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { listWorksForUser } from "@/features/works/services/works-service";
import { worksRepository } from "@/features/works/data/works-repository";
import { WorksPageContent } from "@/features/works/ui/components/works-page-content";

export const metadata = {
  title: "내 작품 — Revis",
};

export default async function WorksPage() {
  const [user, supabaseClient] = await Promise.all([
    requireAuth(),
    createServerSupabaseClient(),
  ]);

  const [worksResult, userPlan] = await Promise.all([
    listWorksForUser({ includeArchived: false }, { supabaseClient, user }),
    worksRepository.getUserPlanById(supabaseClient, user.id),
  ]);

  const works = worksResult.success ? worksResult.data.works : [];

  return <WorksPageContent works={works} userPlan={userPlan ?? "free"} />;
}
```

**Step 7: typecheck + test**

Run: `pnpm typecheck && pnpm test`
Expected: PASS

**Step 8: Commit**

```bash
git add src/app/(auth)/works/ src/features/works/ui/components/work-card.tsx src/features/works/ui/components/work-card.test.tsx src/features/works/ui/components/works-page-content.tsx
git commit -m "feat(rev-30): add works list page — WorkCard, WorksGrid, Server Component"
```

---

### Task 6: 작품 생성 모달 (CreateWorkModal)

**Files:**
- Create: `src/features/works/ui/components/create-work-modal.tsx`
- Create: `src/features/works/ui/components/create-work-modal.test.tsx`

**Step 1: 테스트 작성**

`src/features/works/ui/components/create-work-modal.test.tsx`:

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreateWorkModal } from "@/features/works/ui/components/create-work-modal";

// Mock the server action
vi.mock("@/features/works/actions", () => ({
  createWorkAction: vi.fn(),
}));

describe("CreateWorkModal", () => {
  it("renders form fields when open", () => {
    render(<CreateWorkModal open onClose={() => {}} onCreated={() => {}} />);
    expect(screen.getByText("새 작품 만들기")).toBeInTheDocument();
    expect(screen.getByText("장르")).toBeInTheDocument();
  });

  it("disables submit when title is empty", () => {
    render(<CreateWorkModal open onClose={() => {}} onCreated={() => {}} />);
    const submitButton = screen.getByRole("button", { name: "작품 만들기" });
    expect(submitButton).toBeDisabled();
  });

  it("calls onClose when X button is clicked", async () => {
    const onClose = vi.fn();
    render(<CreateWorkModal open onClose={onClose} onCreated={() => {}} />);
    await userEvent.click(screen.getByLabelText("닫기"));
    expect(onClose).toHaveBeenCalled();
  });
});
```

**Step 2: Run test, verify fail**

Run: `pnpm test src/features/works/ui/components/create-work-modal.test.tsx`
Expected: FAIL

**Step 3: CreateWorkModal 구현**

`src/features/works/ui/components/create-work-modal.tsx`:

```tsx
"use client";

import { useState, useCallback } from "react";
import { X } from "lucide-react";
import type { Work, WorkPlatform } from "@/core/types/work";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { FloatingInput } from "@/core/ui/floating-input";
import { ChipGroup } from "@/core/ui/chip-group";
import { createWorkAction } from "@/features/works/actions";
import { GENRE_PRESETS, PLATFORM_OPTIONS } from "@/features/works/ui/constants";

interface CreateWorkModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (work: Work) => void;
}

export function CreateWorkModal({ open, onClose, onCreated }: CreateWorkModalProps) {
  const [title, setTitle] = useState("");
  const [genre, setGenre] = useState("");
  const [platform, setPlatform] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const canSubmit = title.trim().length > 0 && genre.length > 0 && !submitting;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    setSubmitting(true);
    setErrorMessage("");

    const platformValue: WorkPlatform | undefined =
      platform && platform !== "none" ? (platform as WorkPlatform) : undefined;

    const result = await createWorkAction({
      title: title.trim(),
      genre,
      platform: platformValue ?? "kakaopage",
    });

    setSubmitting(false);

    if (result.success) {
      onCreated(result.data.work);
      setTitle("");
      setGenre("");
      setPlatform("");
    } else {
      setErrorMessage(result.error.message);
    }
  }, [canSubmit, title, genre, platform, onCreated]);

  const handleClose = useCallback(() => {
    if (submitting) return;
    onClose();
    setTitle("");
    setGenre("");
    setPlatform("");
    setErrorMessage("");
  }, [submitting, onClose]);

  return (
    <Modal open={open} onClose={handleClose} maxWidth="md">
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-5">
        <h2 className="text-lg font-bold">새 작품 만들기</h2>
        <button
          onClick={handleClose}
          aria-label="닫기"
          className="rounded-md p-1 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-6">
        {/* Title */}
        <div className="mb-5">
          <FloatingInput
            label="작품 제목"
            value={title}
            onChange={setTitle}
            placeholder="예: 그림자 검의 전설"
          />
        </div>

        {/* Genre */}
        <div className="mb-5">
          <label className="mb-2 block text-xs font-semibold text-ink-light">장르</label>
          <ChipGroup
            options={GENRE_PRESETS.map((g) => ({
              value: g.value,
              label: g.label,
              dotColor: g.dotColor,
            }))}
            value={genre}
            onChange={setGenre}
            columns={4}
          />
        </div>

        {/* Platform */}
        <div className="mb-6">
          <label className="mb-2 block text-xs font-semibold text-ink-light">
            연재 플랫폼 <span className="font-light text-ink-muted">(선택)</span>
          </label>
          <ChipGroup
            options={PLATFORM_OPTIONS.map((p) => ({ value: p.value, label: p.label }))}
            value={platform}
            onChange={setPlatform}
            columns={3}
          />
        </div>

        {/* Error */}
        {errorMessage && (
          <p className="mb-4 rounded-md bg-error/5 px-3 py-2 text-sm text-error">{errorMessage}</p>
        )}

        {/* Submit */}
        <Button
          variant={canSubmit ? "coral" : "secondary"}
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="w-full"
        >
          {submitting ? "만드는 중..." : "작품 만들기"}
        </Button>

        <p className="mt-3 text-center text-xs text-ink-muted">
          작품 정보는 나중에 언제든 수정할 수 있어요.
        </p>
      </div>
    </Modal>
  );
}
```

**Step 4: Run test, verify pass**

Run: `pnpm test src/features/works/ui/components/create-work-modal.test.tsx`
Expected: PASS

**Step 5: Commit**

```bash
git add src/features/works/ui/components/create-work-modal.tsx src/features/works/ui/components/create-work-modal.test.tsx
git commit -m "feat(rev-30): add CreateWorkModal — title, genre, platform form"
```

---

### Task 7: 플랜 제한 배너 + 최종 통합

**Files:**
- Create: `src/features/works/ui/components/plan-limit-banner.tsx`
- Run: Full verification

**Step 1: PlanLimitBanner 구현**

`src/features/works/ui/components/plan-limit-banner.tsx`:

```tsx
import { cn } from "@/core/utils/cn";
import { Button } from "@/core/ui/button";

interface PlanLimitBannerProps {
  className?: string;
}

export function PlanLimitBanner({ className }: PlanLimitBannerProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-lg border border-coral/10 bg-coral/5 px-4 py-3.5",
        className,
      )}
    >
      <p className="text-sm leading-relaxed text-ink-light">
        무료 플랜의 작품 한도(1개)에 도달했어요.{" "}
        <span className="font-semibold text-coral">Pro 플랜</span>으로 업그레이드하면 3작품까지
        관리할 수 있어요.
      </p>
      <Button variant="coral" size="sm" className="ml-4 shrink-0">
        업그레이드
      </Button>
    </div>
  );
}
```

**Step 2: 전체 검증**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: ALL PASS

**Step 3: 수동 확인 (dev server)**

Run: `pnpm dev` → `localhost:3000/works`

확인 사항:
- [ ] 사이드바 내비게이션 렌더링 (내 작품 active)
- [ ] 상단 헤더 렌더링 (검색, 알림, 아바타)
- [ ] 작품 카드 그리드 렌더링 (장르/상태 뱃지)
- [ ] 작품 생성 버튼 클릭 → 모달 오픈
- [ ] 모달에서 제목 입력 + 장르 선택 + 작품 만들기 → 목록에 추가
- [ ] Free 플랜 제한 배너 표시 (2번째 생성 시도 시)
- [ ] ESC로 모달 닫기
- [ ] 반응형: 900px 이하에서 사이드바 숨김

**Step 4: Commit**

```bash
git add src/features/works/ui/components/plan-limit-banner.tsx
git commit -m "feat(rev-30): add PlanLimitBanner, complete works list UI"
```

---

## Acceptance Criteria

- [ ] 작품 목록 페이지(`/works`)에서 카드 그리드로 작품 표시
- [ ] 카드에 제목, 장르 뱃지, 플랫폼 뱃지, 상태 뱃지, 회차 수, 글자 수, 수정일 표시
- [ ] 작품 생성 모달: 제목 + 장르(8종 Pill) + 플랫폼(6종 Pill) + CTA
- [ ] 생성 성공 시 목록에 즉시 반영 (optimistic 또는 state update)
- [ ] Free 플랜 1작품 제한: 배너 + 버튼 비활성화
- [ ] 빈 상태("아직 작품이 없어요") 표시
- [ ] 카드 클릭 → `/works/[workId]`로 이동
- [ ] 모든 색상이 CSS 변수/Tailwind 토큰 사용 (하드코딩 hex 없음)
- [ ] `pnpm typecheck && pnpm lint && pnpm test` 통과
- [ ] 접근성: aria-label, focus ring, keyboard nav

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-02-28 | `episodeCount`/`charCount`는 MVP에서 0 표시 | `Work` 타입에 포함되지 않으며, JOIN 추가보다 Phase 2에서 denormalized 컬럼 검토가 적절 |
| 2026-02-28 | Server Component에서 서비스 직접 호출 | ARCHITECTURE.md 레이어 규칙 — SC는 Services, Data 모두 import 가능 |
| 2026-02-28 | platform 미선택 시 기본값 처리 필요 | `createWorkInputSchema`에서 `platform`이 required. UI에서 "미정" 선택 시 기본값 또는 스키마 수정 검토 |
| 2026-02-28 | Tailwind `animate-in` 없으면 CSS keyframe 대체 | `tailwindcss-animate` 플러그인 설치 여부 구현 시 결정 |

## Risks & Open Questions

- [ ] `FloatingInput` 승격 시 auth 기존 import 깨질 수 있음 → Step 11에서 경로 업데이트
- [ ] `createWorkInputSchema`에서 `platform`이 required인데 "미정" 케이스 처리 → 스키마를 `.optional()`로 수정하거나 UI에서 기본값 강제
- [ ] `Work` 타입에 `episodeCount` 없음 → MVP에서는 0 표시, Phase 2에서 해결
- [ ] 모달 애니메이션(`animate-in`, `slide-in-from-bottom-4`)은 `tailwindcss-animate` 의존 → 설치 또는 커스텀 CSS 대체

## Rollback Plan

- git revert로 모든 FE 코드 복구 가능
- 백엔드(actions, services, data) 변경 없음
