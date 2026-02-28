# REV-3 작품 & 회차 CRUD (Backend) 실행 계획

**Status:** Completed  
**Author:** Agent  
**Created:** 2026-02-28  
**Last Updated:** 2026-02-28  
**Linear:** REV-3 (parent), REV-32 (backend subissue)  
**Related Spec:** `docs/revis-backend-plan.md`, `docs/ARCHITECTURE.md`, `docs/GOLDEN_PRINCIPLES.md`, `docs/SECURITY.md`

## Goal

REV-3의 수락 기준 중 **백엔드 범위**(작품/회차 CRUD Server Actions + Zod 경계 검증, Free 플랜 1작품 제한, RLS 차단 확인)를 만족하는 구현 계획을 확정하고, 실제 구현은 REV-32 계획을 기준으로 단계별 PR로 수행할 수 있게 만든다.

## Context

- Linear `REV-3`는 작품/회차 CRUD의 **BE + FE**를 포함한다.
- 본 문서는 **백엔드 영역만** 다루며, FE는 `REV-30`, `REV-31`에서 진행한다.
- DB 스키마 및 RLS는 `REV-1` 마이그레이션(`supabase/migrations/20260227191500_rev1_initial_schema.sql`)에 기본 정의가 존재한다(`works`, `episodes`, `UNIQUE(work_id, episode_number)` 포함).

## Non-Goals

- 작품/회차 UI 구현(목록, 폼, 드래그 정렬, 에디터 진입) — `REV-30`, `REV-31`
- 자동 저장/스냅샷/버전 롤백(에디터 상세) — 별도 이슈
- AI 분석 파이프라인(analysis_jobs) 연동 — 별도 이슈

## Approach

- Server Actions 경계에서 Zod로 입력을 파싱하고, 서비스/데이터 레이어로 전달한다.
- 인증/세션은 이미 존재하는 `src/core/auth/auth-session.ts`(예: `requireAuth`)와 `src/core/db/supabase/server.ts`를 사용한다.
- 구현 상세(파일 구조, 에러 코드, 테스트 전략)는 `plan-rev-32-works-and-episodes-crud-server-actions-and-zod.md`를 단일 실행 계획(SoT)으로 둔다.

## Steps

1. [x] **REV-3 백엔드 요구사항 확정(의사결정 잠금)**
   - Affected: 본 계획 문서, `plan-rev-32-...` 문서
   - Acceptance:
     - `genre/platform` 입력 제한(열거형 범위)과 삭제/정렬/상태 전이 규칙이 Decision Log에 잠김
     - FE(`REV-30/31`)가 호출할 Server Actions 인터페이스가 명시됨
   - Completed: 2026-02-28

2. [x] **REV-32 실행 계획(백엔드 구현) 수행**
   - Affected: `docs/plans/features/plan-rev-32-works-and-episodes-crud-server-actions-and-zod.md`
   - Acceptance:
     - REV-32의 단계별 체크박스가 실제 PR 단위로 진행될 수 있게 준비됨
   - Completed: 2026-02-28

3. [x] **수락 기준 검증(백엔드 관점) 및 Linear 로그**
   - Acceptance:
     - `pnpm typecheck`, `pnpm lint`, `pnpm test` 통과
     - Free 플랜 1작품 제한 위반 시 `PLAN_LIMIT_EXCEEDED`로 거절됨
     - 다른 유저의 `works/episodes` 접근이 RLS로 차단됨(로컬 Supabase 또는 최소 재현 시나리오로 확인)
   - Completed: 2026-02-28

## Acceptance Criteria (Overall)

- [x] REV-3의 백엔드 범위 수락 기준을 충족한다.
- [x] FE 티켓(`REV-30`, `REV-31`)이 의존할 Server Actions 계약이 문서로 명확하다.
- [x] `docs/GOLDEN_PRINCIPLES.md` 위반(경계 검증/에러 포맷/레이어링)이 없다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-02-28 | REV-3 백엔드 구현의 SoT는 `REV-32` 계획 문서로 둔다 | 중복 계획을 줄이고, 실행 체크리스트를 1곳에 모으기 위함 |
| 2026-02-28 | `REV-32`의 Recommendation을 의사결정으로 잠금 | FE/BE 인터페이스 드리프트를 막고, 구현을 즉시 시작할 수 있게 하기 위함 |

## Risks & Open Questions

- [x] `platform`은 enum(`kakaopage` \| `munpia` \| `novelpia` \| `series` \| `ridi`), `genre`는 string(프리셋은 UI)
- [x] 작품 삭제는 `status=archived`로 처리(soft delete)
- [x] 회차 순서 변경은 `reorderEpisodesAction`으로 서버에서 원자적으로 처리(가능하면 단일 RPC)
- [x] 회차 상태 전이는 양방향(스킵 허용)으로 둔다 (`draft`/`reviewing`/`proofread`/`ready`/`published`)
- [x] `episode_number = 0`은 허용하고 프롤로그는 `episode_type` 필드로 식별
- [x] reorder는 사용자가 준 순서를 존중하되 번호는 연속으로 재부여

## Rollback Plan

- 애플리케이션 코드 변경은 git revert로 즉시 복구
- (DB 마이그레이션이 추가될 경우) 역방향 마이그레이션으로 함수/제약을 제거하고 로컬 DB를 재생성
