# REV-3 작품 & 회차 CRUD Frontend 실행 계획

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Status:** In Progress
**Author:** Agent
**Created:** 2026-02-28
**Last Updated:** 2026-02-28
**Linear:** REV-3 (parent), REV-30 (works UI), REV-31 (episodes UI)
**Related:** `plan-rev-3-works-and-episodes-crud-backend.md` (completed), `plan-rev-32-works-and-episodes-crud-server-actions-and-zod.md` (completed)
**Design Reference:** `docs/design/revis-works.jsx`

**Goal:** REV-3의 프론트엔드 범위(작품 목록/생성 UI + 회차 목록/관리 UI)를 구현한다.

**Architecture:** Server Component에서 서비스 레이어로 데이터를 조회하고, Client Component에서 Server Action을 호출해 뮤테이션을 수행한다. 공유 디자인 인프라(globals.css, core UI 컴포넌트, 레이아웃)는 REV-30에서 선행 구축하고 REV-31이 이를 재사용한다.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 3, lucide-react (icons), Vitest + React Testing Library

---

## Context

- **백엔드 완료:** REV-32에서 Server Actions + Zod 검증 + 서비스/데이터 레이어가 구현됨.
  - `src/features/works/actions.ts` — 11개 Server Actions
  - `src/core/types/work.ts`, `src/core/types/episode.ts` — Zod 스키마 + 도메인 타입
  - `src/features/works/services/works-service.ts` — 비즈니스 로직
- **미구현 인프라:** `globals.css`(CSS 토큰), core UI 컴포넌트(Badge, Modal 등), 레이아웃(AppShell, Sidebar, Header), `(auth)` 라우트 그룹 전체가 아직 없음.
- **디자인:** `docs/design/revis-works.jsx`에 인라인 스타일 기반 프로토타입이 존재. 실구현은 Tailwind + CSS 변수로 전환.

## Execution Order

```
REV-30 (작품 목록 & 생성 폼 UI)
├── Task 1: 디자인 인프라 (globals.css, 폰트, lucide-react)
├── Task 2: Core UI 컴포넌트 (Badge, Modal, ChipGroup, EmptyState)
├── Task 3: 레이아웃 (AppShell + Sidebar + Header + (auth) layout)
├── Task 4: 작품 도메인 UI 상수
├── Task 5: 작품 목록 페이지 (Server Component + Client Grid + Card)
├── Task 6: 작품 생성 모달
└── Task 7: 플랜 제한 배너 + 통합

REV-31 (회차 목록 & 관리 UI)  ← REV-30 완료 후
├── Task 1: 작품 상세 라우트 + Server Component
├── Task 2: 회차 목록 컴포넌트
├── Task 3: 회차 행 컴포넌트 + 액션
├── Task 4: 회차 생성 모달
├── Task 5: 회차 삭제 확인 모달
├── Task 6: 회차 순서 변경 (Up/Down)
└── Task 7: 상태 필터 + 통합
```

## Design ↔ Backend Mapping Decisions

### Genre (UI 프리셋 → backend string)

백엔드는 `genre: string`으로 저장. UI는 프리셋 목록을 제공하되, 값은 그대로 문자열로 전송.

| UI Value | UI Label | Color Token |
|----------|----------|-------------|
| `fantasy` | 판타지 | `purple` |
| `hunter` | 헌터물 | `coral` |
| `regression` | 회귀물 | `info` |
| `romance` | 로맨스 | `#EC4899` → CSS var `--genre-romance` 추가 |
| `academy` | 아카데미 | `warning` |
| `possession` | 빙의/환생 | `success` |
| `martial` | 무협 | `#B45309` → CSS var `--genre-martial` 추가 |
| `modern` | 현대물 | `ink-light` |

### Platform (UI → backend enum)

| UI Value | UI Label | Backend Value | Notes |
|----------|----------|--------------|-------|
| `kakaopage` | 카카오페이지 | `kakaopage` | UI에서도 백엔드 값을 그대로 사용 |
| `munpia` | 문피아 | `munpia` | |
| `novelpia` | 노벨피아 | `novelpia` | |
| `series` | 네이버 시리즈 | `series` | |
| `ridi` | 리디 | `ridi` | |
| (선택 안 함) | 미정 | `null` (전송하지 않음) | 디자인의 `none`은 UI-only |

### Work Status (backend → UI display)

| Backend | UI Label | Color |
|---------|----------|-------|
| `active` | 연재 중 | `success` |
| `completed` | 완결 | `ink-muted` |
| `hiatus` | 휴재 | `warning` |
| `archived` | (목록에서 필터링) | — |

> 디자인의 `preparing`(준비 중)은 별도 백엔드 상태가 없음. `active` + `episodes === 0`일 때 UI에서 "준비 중"으로 표시하는 것은 Phase 2에서 검토. MVP에서는 모두 "연재 중"으로 표시.

### Episode Status (backend → UI display)

| Backend | UI Label | Color |
|---------|----------|-------|
| `draft` | 초안 | `ink-muted` |
| `reviewing` | 퇴고 중 | `warning` |
| `proofread` | 교정 완료 | `purple` |
| `ready` | 발행 준비 | `success` |
| `published` | 발행 완료 | `info` |

> 디자인 프로토타입에서 `proofread`가 누락되어 있으나, 백엔드 상태 전이(draft → reviewing → proofread → ready → published)에 맞춰 5단계 모두 표시.

## Acceptance Criteria (Overall)

- [ ] 작품 생성 → 목록에 표시
- [ ] 회차 생성 → 에디터 진입 가능 (에디터 페이지는 placeholder)
- [ ] Free 플랜: 1작품 제한 적용 (배너 + 버튼 비활성화)
- [ ] 모든 UI가 Tailwind + CSS 변수 사용 (하드코딩된 hex 없음)
- [ ] `pnpm typecheck && pnpm lint && pnpm test` 통과
- [ ] `prefers-reduced-motion` 존중
- [ ] WCAG AA 접근성 기본 준수 (aria-label, focus ring, contrast)

## Non-Goals

- 에디터(Tiptap) 구현 — 별도 이슈
- 코덱스/모순/복선 등 다른 기능 UI
- 다크 모드
- i18n (next-intl)
- 드래그 앤 드롭 (회차 순서 변경은 Up/Down 버튼으로 처리)
- 실시간 데이터 갱신 (SWR/React Query) — MVP는 페이지 로드 시 fetch

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-02-28 | 디자인의 인라인 스타일을 Tailwind + CSS 변수로 전환 | 디자인 시스템 일관성, CLAUDE.md "Never hardcode hex" 규칙 |
| 2026-02-28 | `platform` UI 값을 백엔드 enum과 동일하게 통일 | 매핑 레이어 불필요, 디자인의 `kakao` → `kakaopage`로 수정 |
| 2026-02-28 | `preparing` 상태를 MVP에서 제외 | 백엔드에 대응 상태 없음. Phase 2에서 에피소드 카운트 기반 분기 검토 |
| 2026-02-28 | 회차 순서 변경은 Up/Down 버튼 (드래그 아님) | MVP 복잡도 축소, 디자인 프로토타입도 버튼 기반 |
| 2026-02-28 | `FloatingInput`을 auth → core로 승격 | works 폼에서도 사용하므로 No Cross-Feature Import 규칙 준수 |
| 2026-02-28 | 아이콘 라이브러리로 `lucide-react` 채택 | DESIGN.md 명시, tree-shakeable, Lucide 스타일 일관성 |
| 2026-02-28 | Server Component에서 서비스 직접 호출 (read), Client Component에서 Server Action 호출 (mutate) | ARCHITECTURE.md 레이어 규칙 준수 |

## Risks & Open Questions

- [ ] `globals.css`가 아직 없어 CSS 변수가 런타임에 정의되지 않음 → REV-30 Task 1에서 해결
- [ ] `lucide-react` 미설치 → REV-30 Task 1에서 `pnpm add -E lucide-react`
- [ ] Next.js 16 `next/font` API 변경사항 확인 필요 → Context7 참조
- [ ] `FloatingInput` 승격 시 auth 기능에 영향 없는지 확인 필요
- [ ] `supabase.generated.ts`가 placeholder 상태 → 타입 안전성은 도메인 타입(`Work`, `Episode`)으로 보장

## Rollback Plan

- 모든 프론트엔드 코드는 git revert로 즉시 복구 가능
- 백엔드(Server Actions, 서비스, 데이터 레이어)에 변경 없음
- DB 마이그레이션 추가 없음
