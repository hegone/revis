# REV-32 작품 & 회차 CRUD Server Actions + Zod 검증 실행 계획

**Status:** Completed  
**Author:** Agent  
**Created:** 2026-02-28  
**Last Updated:** 2026-02-28  
**Linear:** REV-32  
**Parent:** REV-3  
**Related Spec:** `docs/revis-backend-plan.md`, `docs/ARCHITECTURE.md`, `docs/GOLDEN_PRINCIPLES.md`, `docs/SECURITY.md`

## Goal

작품/회차 CRUD를 위한 **Server Actions(backend boundary)** 를 구현한다.

- works CRUD + Zod 경계 검증
- episodes CRUD + Zod 경계 검증
- Free 플랜 1작품 제한
- `episode_number UNIQUE(work_id, episode_number)` 제약을 깨지 않는 생성/수정/정렬 지원
- 회차 `status` 상태 전이 검증

## Context

- DB 스키마는 `REV-1`에서 이미 생성됨: `public.works`, `public.episodes` 및 RLS 정책 포함.
- 인증 경계는 `REV-2`에서 구현됨: `src/core/auth/auth-session.ts`(예: `requireAuth`) + `src/core/db/supabase/server.ts`.
- 현재 레포에는 `features/auth`만 존재하며, 작품/회차 도메인 코드(타입/서비스/액션)는 비어 있다.

## Non-Goals

- UI 구현(목록/폼/드래그 정렬/에디터 화면) — `REV-30`, `REV-31`
- 에디터 자동 저장/버전 스냅샷/롤백(episode_versions) — 별도 이슈
- REST API Routes(`/app/api/...`) 제공 — 본 이슈에서는 Server Actions로 한정

## Approach

- **레이어링:** `Types → Data → Services → Actions(Server)` 순서로 만든다(ARCHITECTURE.md 준수).
- **경계 검증:** Server Actions에서 입력을 Zod로 `safeParse`하고, 실패 시 표준 에러 객체를 반환한다.
- **인증/권한:** Server Actions 시작에서 `requireAuth()`로 인증을 강제하고, DB 접근은 세션 기반 Supabase Server Client로 수행해 RLS를 2차 방어선으로 둔다.
- **에러 포맷:** `docs/revis-backend-plan.md`의 `{ error: { code, message, details? } }`를 따른다(기존 auth 액션과 호환을 위해 `success` union은 유지 가능).
- **민감 데이터 로깅 금지:** `content_json`, `content_text` 등 원고/회차 콘텐츠는 logger context에 포함하지 않는다.

## Steps

1. [x] **도메인 타입/열거형 + Zod 스키마 정의**
   - Affected files/packages:
     - Create: `src/core/types/work.ts` (Work/WorkStatus/Platform + Zod)
     - Create: `src/core/types/episode.ts` (Episode/EpisodeStatus + Zod)
     - (선택) Create: `src/core/types/api-error.ts` (공통 에러 타입)
   - Scope:
     - `WorkStatus`, `EpisodeStatus`는 DB CHECK 제약과 동일한 값 집합을 사용
     - `platform`은 **MVP 열거값**을 Decision Log로 잠그고 Zod에서 검증, `genre`는 string(프리셋은 UI)로 검증
     - Server Actions 입력용 스키마(예: create/update work, create/update episode, reorder payload)를 분리 정의
   - Acceptance:
     - 모든 외부 입력(폼/클라이언트 호출) 경계에서 `safeParse` 가능한 스키마가 준비됨
     - enum parsing을 `as SomeEnum`로 처리하지 않음(GOLDEN_PRINCIPLES.md 2.4)
   - Completed: 2026-02-28

2. [x] **데이터 레이어(Repository) 구현**
   - Affected files/packages:
     - Create: `src/features/works/data/works-repository.ts`
     - Create: `src/features/works/data/episodes-repository.ts`
   - Scope (examples):
     - Works: `listWorksForUser()`, `getWorkById()`, `createWork()`, `updateWork()`, `archiveWorkOrDeleteWork()`
     - Episodes: `listEpisodesByWork()`, `getEpisodeById()`, `createEpisode()`, `updateEpisode()`, `deleteEpisode()`
     - Supabase 쿼리 결과는 nullable/unknown을 경계에서 좁히고(명시적 체크) 서비스로 전달
   - Acceptance:
     - DB 에러는 silent swallow 없이 throw 또는 typed error로 매핑됨(GOLDEN_PRINCIPLES.md 4.1)
     - RLS 의존 쿼리는 세션 기반 server client로만 수행됨(임의 service role 금지)
   - Completed: 2026-02-28

3. [x] **서비스 레이어(비즈니스 규칙) 구현**
   - Affected files/packages:
     - Create: `src/features/works/services/works-service.ts`
   - Scope:
     - Free 플랜 1작품 제한: `public.users.plan` + 현재 작품 수 카운트로 `PLAN_LIMIT_EXCEEDED` 반환
     - 회차 상태 전이 검증(예: draft → reviewing → proofread → ready → published)
     - (정렬) `episode_number` 변경이 필요한 경우, UNIQUE 제약 충돌을 피하는 서버 측 전략을 제공
   - Acceptance:
     - 제한/검증 실패는 `{ error: { code, message, details? } }`로 일관되게 반환됨
     - 상태 전이 규칙이 테스트로 고정됨(추후 회귀 방지)
   - Completed: 2026-02-28

4. [x] **Server Actions 구현(작품/회차 CRUD 경계)**
   - Affected files/packages:
     - Create: `src/features/works/actions.ts`
   - Scope (예시 Action 목록):
     - Works: `createWorkAction`, `updateWorkAction`, `archiveWorkAction`(또는 delete), `listWorksAction`, `getWorkAction`
     - Episodes: `createEpisodeAction`, `updateEpisodeAction`, `deleteEpisodeAction`, `listEpisodesAction`, `getEpisodeAction`, `(선택) reorderEpisodesAction`, `(선택) updateEpisodeStatusAction`
     - 각 액션은 입력 Zod 파싱 → `requireAuth` → service 호출 → 결과 반환
   - Acceptance:
     - 검증 실패/권한 실패/한도 초과/존재하지 않음 케이스가 각각 다른 에러 코드로 구분됨
     - 클라이언트 컴포넌트가 `data/`나 `services/`를 직접 import하지 않아도 되는 경계가 완성됨
   - Completed: 2026-02-28

5. [x] **테스트 추가(에러 경로 포함)**
   - Affected files/packages:
     - Create: `src/features/works/actions.test.ts`
     - Create: `src/features/works/services/works-service.test.ts`
     - (필요 시) repository 테스트는 Supabase client를 stub/mock하여 단위 테스트로 유지
   - Scope:
     - Zod 검증 실패(필수 필드 누락/enum 불일치)
     - Free 플랜 1작품 제한 초과
     - status 전이 금지 케이스
     - episode_number 충돌 케이스(정렬/수정 시)
   - Acceptance:
     - 테스트 파일은 happy-path만 두지 않고 실패/엣지 케이스를 포함함(GOLDEN_PRINCIPLES.md 8.4)
   - Completed: 2026-02-28

6. [x] **검증 및 문서/Linear 업데이트**
   - Scope:
     - 로컬 검증: `pnpm typecheck && pnpm lint && pnpm test`
     - (선택) `pnpm db:generate`로 로컬 Supabase 타입 재생성 후, 생성된 타입이 빈 스텁이 아닌지 확인
     - Linear `REV-32`에 Verification/요약 코멘트(명령 + 결과) 기록
   - Acceptance:
     - CI 게이트 명령이 모두 통과함
     - 결정/리스크가 Decision Log에 반영됨
   - Completed: 2026-02-28

## Acceptance Criteria (Overall)

- [x] works CRUD Server Actions가 동작하며 입력은 Zod로 검증된다.
- [x] episodes CRUD Server Actions가 동작하며 `UNIQUE(work_id, episode_number)`를 위반하지 않는다.
- [x] Free 플랜에서 작품 생성이 1개로 제한된다(초과 시 `PLAN_LIMIT_EXCEEDED`).
- [x] 회차 `status` 상태 전이가 규칙을 위반하면 거절된다.
- [x] RLS로 타 사용자 데이터 접근이 차단된다(최소 1개 시나리오로 확인).
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test` 모두 통과한다.
- [x] `docs/GOLDEN_PRINCIPLES.md` 위반이 없다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-02-28 | Works/Episodes는 `src/features/works` 단일 도메인으로 구현 | 작품/회차는 강결합이며, 교차 feature import를 피하면서 경계를 단순화하기 위함 |
| 2026-02-28 | Server Actions 입력은 Zod `safeParse`로 검증 | 경계 검증 원칙(2.1)과 enum 안전 파싱(2.4)을 강제하기 위함 |
| 2026-02-28 | `platform`은 enum(`kakaopage` \| `munpia` \| `novelpia` \| `series` \| `ridi`), `genre`는 string(프리셋은 UI) | 장르는 확장 빈도가 높고, 플랫폼은 MVP 범위에서 값 집합이 안정적이기 때문 |
| 2026-02-28 | 작품 삭제는 `status=archived`로 처리(soft) | 스키마 변경 없이 복구 가능하고, MVP에서 데이터 보존이 유리하기 때문 |
| 2026-02-28 | 회차 순서 변경은 `reorderEpisodesAction`으로 서버에서 원자적 지원 | UNIQUE 충돌/부분 실패/경합 리스크를 줄이기 위함 |
| 2026-02-28 | 회차 상태 전이는 양방향(스킵 허용)으로 둔다 | 수정/되돌리기 등 편집 워크플로우를 방해하지 않기 위함 |
| 2026-02-28 | `episode_number = 0`을 허용하고, 프롤로그 식별은 `episode_type` 필드로 처리 | 번호 정책(0 허용)과 도메인 의미(프롤로그 라벨)를 분리해 확장성을 확보하기 위함 |
| 2026-02-28 | 회차 reorder는 사용자가 준 순서를 존중하되 번호는 연속으로 재부여 | 드래그 결과를 그대로 반영하면서 `UNIQUE(work_id, episode_number)` 정합성을 유지하기 위함 |

## Risks & Open Questions

- [x] `platform`은 enum(`kakaopage` \| `munpia` \| `novelpia` \| `series` \| `ridi`), `genre`는 string(프리셋은 UI)로 처리
- [x] 작품 삭제는 `status=archived`로 처리(soft delete)
- [x] 회차 순서 변경은 `reorderEpisodesAction`으로 서버에서 원자적으로 처리(가능하면 단일 RPC)
- [x] 회차 상태 전이는 양방향(스킵 허용)으로 둔다 (`draft`/`reviewing`/`proofread`/`ready`/`published`)
- [x] `episode_number = 0` 허용, 프롤로그 의미는 `episode_type`으로 판별
- [x] reorder는 입력 순서를 존중, 번호는 연속(0이 존재하면 0..N-1 / 없으면 1..N)

## Rollback Plan

- 애플리케이션 코드(Server Actions / service / repository)는 revert로 즉시 복구
- (정렬을 위한 DB 함수/RPC 추가 시) 역방향 마이그레이션으로 함수 제거 후 `pnpm db:migrate` 재실행
