# REV-4 에디터 자동 저장 & 버전 관리 (Backend) 실행 계획

**Status:** Draft  
**Author:** Agent  
**Created:** 2026-02-28  
**Last Updated:** 2026-02-28  
**Linear:** REV-4 (parent), REV-36, REV-37  
**Related Spec:** `docs/revis-backend-plan.md`(§6), `docs/ARCHITECTURE.md`, `docs/GOLDEN_PRINCIPLES.md`, `docs/SECURITY.md`, `docs/design/revis-editor.jsx`

## Goal

REV-4 수락 기준 중 **백엔드 범위**(자동 저장 API, JSON↔Plain Text 이중 저장, 글자 수/집필 시간 메타 업데이트, 버전 스냅샷/목록/롤백 API)를 구현 가능한 실행 계획으로 잠그고, `REV-36`, `REV-37`을 PR 단위로 안전하게 수행할 수 있게 한다.

## Context

- DB 스키마/RLS는 이미 존재한다: `public.episodes`, `public.episode_versions` (`supabase/migrations/20260227191500_rev1_initial_schema.sql`)
- 작품/회차 CRUD Server Actions + Zod 경계는 `REV-32`에서 구현됐다: `src/features/works/*`
- 에디터 UI 컨셉(저장 상태, 버전 이력 드롭다운, 글자 수, 집필 타이머)은 `docs/design/revis-editor.jsx`에 있다.
- 백엔드 계약의 기준은 `docs/revis-backend-plan.md`(§6.2~6.4)를 따른다.

## Non-Goals

- Tiptap 에디터 통합/자동 저장 클라이언트 디바운스/UI(저장 상태 표시) — `REV-33`, `REV-34`
- 에디터 레이아웃(사이드바/상태 전환 UI) — `REV-35`
- 분석 파이프라인/코덱스/모순/복선 기능 구현 (단, `trigger=analysis` 스냅샷 생성 API는 계약만 열어둔다)

## Approach

- **Boundary:** 고빈도 호출(자동 저장/롤백/버전 목록)은 `app/api/**` Route Handlers로 제공한다.
  - API Route는 `Services → Data → DB`를 호출한다(ARCHITECTURE.md 준수).
  - 입력(Params/Body)은 Route Handler 경계에서 Zod로 파싱한다(GOLDEN_PRINCIPLES.md §2).
- **Endpoints (MVP):**
  - `PATCH /api/works/:workId/episodes/:episodeId` — 자동 저장(스냅샷 생성 없음) + `episodes.version` 증가 + `writing_time_seconds` 누적
  - `GET /api/works/:workId/episodes/:episodeId` — 에디터 로딩/복원용(최신 content 반환)
  - `GET /api/works/:workId/episodes/:episodeId/versions` — 버전 목록 조회
  - `POST /api/works/:workId/episodes/:episodeId/versions` — 스냅샷 생성(수동 저장/분석/상태 변경 트리거)
  - `POST /api/works/:workId/episodes/:episodeId/rollback` — 특정 버전으로 롤백(사전 스냅샷 포함)
- **Content safety:** 원고(`content_json`, `content_text`)는 logger context에 절대 포함하지 않는다(SECURITY.md).
- **Char counts:** `char_count`, `char_count_with_spaces`는 서버에서 `content_text` 기준으로 계산하여 저장한다.
  - 계산 기준은 `docs/design/revis-editor.jsx`(공백 제거는 `\\s` 기준)과 동일하게 맞춘다.
- **Versioning model:**
  - 자동 저장은 **스냅샷(episode_versions)을 만들지 않는다**. 대신 `episodes.version`만 증가시킨다.
  - 스냅샷은 `manual | status_change | analysis | pre_rollback`에서만 생성한다(`docs/revis-backend-plan.md` §6.3~6.4).
  - 회차당 스냅샷 최대 50개. 초과 시 `trigger=auto`(또는 정책상 삭제 대상)부터 오래된 것부터 정리한다.
- **Status-change snapshot:**
  - `updateEpisodeStatusAction` 경로에서 상태 변경 성공 시 `trigger=status_change` 스냅샷을 생성한다.
  - 원자성이 필요하면(경합/유실 리스크) DB 함수(RPC)로 승격한다. MVP에서는 2-step(스냅샷 → 상태 업데이트 또는 그 반대) 중 하나로 결정하고 Decision Log에 잠근다.

## Steps

1. [ ] **API 계약/에러 코드/타입 잠금 (REV-4 BE 범위)**
   - Affected files/packages:
     - Create: `src/core/types/episode-version.ts` (EpisodeVersion + Trigger enum + Zod)
     - Update: `src/core/types/episode.ts` (autosave/rollback 입력 스키마가 필요하면 추가)
     - Create: `src/features/works/services/episode-version-service.ts` (버전/롤백 서비스)
   - Acceptance:
     - 위 Endpoints의 Request/Response 스키마가 문서(본 계획 또는 타입)로 고정됨
     - 에러 코드가 최소 집합으로 합의됨(예: `VALIDATION_ERROR`, `NOT_FOUND`, `STATUS_TRANSITION_CONFLICT`, `VERSION_NOT_FOUND`, `VERSION_LIMIT_EXCEEDED`)
   - Completed:

2. [ ] **REV-36 — 자동 저장 API + 이중 저장(restore 포함)**
   - Affected files/packages:
     - Create: `app/api/works/[workId]/episodes/[episodeId]/route.ts`
     - Update: `src/features/works/data/episodes-repository.ts` (autosave에 필요한 원자적 업데이트 방식 추가)
     - Update/Create: `src/features/works/services/works-service.ts` 또는 `src/features/works/services/episode-editor-service.ts` (autosave 도메인 규칙)
     - Update: `src/features/works/data/repository-error.ts` (필요 시 autosave용 에러 매핑 추가)
   - Scope:
     - PATCH payload: `{ content_json, content_text, writing_time_delta_seconds, client_version }` (optimistic concurrency)
     - `episodes` 업데이트: content_json/content_text + char counts(서버 계산) + `writing_time_seconds += delta` + `version += 1`
     - GET: 최신 episode(content + meta) 반환(새로고침 복원)
   - Acceptance:
     - 자동 저장 성공 시 저장 시각/버전이 응답으로 제공됨
     - 자동 저장 실패 시 표준 에러 포맷으로 실패 원인이 구분됨(Validation/NotFound/RLS/Unexpected)
     - 원고 내용이 로그로 남지 않음
   - Completed:

3. [ ] **REV-37 — 버전 스냅샷(생성/목록) + 롤백 API**
   - Affected files/packages:
     - Create: `app/api/works/[workId]/episodes/[episodeId]/versions/route.ts`
     - Create: `app/api/works/[workId]/episodes/[episodeId]/rollback/route.ts`
     - Create: `src/features/works/data/episode-versions-repository.ts`
     - Create/Update: `src/features/works/services/episode-version-service.ts`
     - Update: `src/features/works/services/works-service.ts` (상태 변경 시 `status_change` 스냅샷 생성 연결)
   - Scope:
     - `POST /versions`: trigger(`manual|analysis`) 기반 스냅샷 생성 (`status_change`/`pre_rollback`는 내부 생성)
     - `GET /versions`: 최신 순 목록 반환(콘텐츠 원문은 포함하지 않음; 메타만)
     - `POST /rollback`: `pre_rollback` 스냅샷 생성 → target 버전 복원 → `episodes.version += 1`
     - 스냅샷 50개 보관 정책 적용(초과 시 삭제)
   - Acceptance:
     - 버전 목록이 UI에 필요한 최소 메타(version_no, trigger, created_at, char_count)를 제공
     - 롤백 성공 시 `restored_version_no`와 `episodes.version`(new version)이 응답으로 제공됨
     - 상태 변경 시 스냅샷이 생성되어 "버전 이력"에서 추적 가능
   - Completed:

4. [ ] **테스트 + 검증 + Linear 로그**
   - Affected files/packages:
     - Update/Create: `src/features/works/services/*.test.ts` (에러 경로 포함)
     - (필요 시) Update: `src/features/works/actions.test.ts` 또는 route handler 단위 테스트
   - Verification:
     - `pnpm typecheck`
     - `pnpm lint`
     - `pnpm test`
   - Acceptance:
     - 실패/엣지 케이스(Validation, NotFound, archived work mutation, rollback target missing, snapshot limit)를 테스트로 고정함
     - status 전이가 양방향이며, 스킵(앞/뒤)이 허용됨을 테스트로 고정함
     - Linear `REV-4`, `REV-36`, `REV-37`에 Verification(명령+결과) 코멘트가 남음
   - Completed:

## Acceptance Criteria (Overall)

- [ ] 자동 저장 API가 이중 저장(JSON+text)을 수행하고, 집필 시간/글자 수 메타가 일관되게 갱신된다.
- [ ] 버전 스냅샷 생성/목록/롤백 API가 동작하며, 롤백 전 현재 상태가 보존된다.
- [ ] 모든 외부 입력은 Zod로 파싱된다(Params/Body).
- [ ] 원고 내용이 로그로 노출되지 않는다.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`가 통과한다.
- [ ] `docs/GOLDEN_PRINCIPLES.md` 위반이 없다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-02-28 | 자동 저장/버전/롤백은 `app/api/**` Route Handler로 제공 | 고빈도 호출(autosave) + FE(fetch) 흐름과 `docs/revis-backend-plan.md`(§6.2~6.4) 경로에 맞추기 위함 |
| 2026-02-28 | 글자 수는 서버에서 `content_text` 기준으로 계산 | 클라이언트 계산 오차/조작을 방지하고 "정확도 100%" 요구를 보수적으로 만족하기 위함 |
| 2026-02-28 | autosave는 `client_version`을 **필수**로 요구 | 멀티 탭/동시 저장에서 stale write를 차단하여 데이터 유실 리스크를 낮추기 위함 |
| 2026-02-28 | autosave는 episode status와 무관하게 허용 | “상태 변경 이후에도 수정/보정” 워크플로우를 막지 않기 위함 |
| 2026-02-28 | status 전이는 양방향(스킵 허용)으로 둔다 | 수정/되돌리기 등 편집 워크플로우를 방해하지 않기 위함 |

## Risks & Open Questions

- [x] (계약) autosave 경합 처리: `client_version` 기반 optimistic concurrency를 **요구**
- [x] (정책) autosave는 `status`에 무관하게 허용 (발행 후 수정/보정 포함)
- [x] (정책) status 전이는 **양방향(정방향/역방향)**, 스킵 허용 (UI 컨셉은 추후 동기화)
- [ ] (DB) 스냅샷 50개 정책에서 삭제 대상 우선순위(`auto`만 삭제 vs 전체 oldest) 확정 필요

## Rollback Plan

- 애플리케이션 코드(API routes/service/repository)는 git revert로 즉시 복구한다.
- (DB 마이그레이션/RPC를 추가하는 경우) 역방향 마이그레이션으로 함수/제약을 제거하고 `pnpm db:migrate`로 재적용한다.
