# REV-47 제안 승인/거절/수정 API + 코덱스 반영 Backend

**Status:** Draft
**Author:** Agent
**Created:** 2026-03-07
**Last Updated:** 2026-03-07
**Linear:** REV-47
**Parent:** REV-7
**Assigned Agent:** Codex CLI
**Depends on:** REV-46, REV-40, REV-41
**Related Spec:** `docs/revis-backend-plan.md`, `docs/ARCHITECTURE.md`, `docs/GOLDEN_PRINCIPLES.md`, `docs/RELIABILITY.md`, `docs/SECURITY.md`

## Goal

작가가 `codex_suggestions`를 승인/거절/수정할 수 있는 backend 경로를 완성한다. 완료 기준은 다음과 같다.

- `new_entry` / `update_entry` suggestion을 approve/reject/modify 할 수 있다.
- 승인 또는 수정 승인 시에만 `codex_entries`/`codex_changelog`/임베딩 갱신이 일어난다.
- 기존 `new_relation` suggestion resolution 흐름과 충돌하지 않고, 가능한 한 같은 패턴을 재사용한다.

## Context

- 현재 repo에는 이미 relation suggestion resolution이 있다:
  - `src/features/codex/services/codex-link-service.ts`
  - `src/features/codex/data/codex-suggestions-repository.ts`
  - `src/features/codex/actions.ts`
- REV-40/41로 codex create/update/changelog/embedding 갱신 패턴이 구현돼 있다.
- 따라서 REV-47은 suggestion resolution을 위한 side-effect chain을 새로 발명하는 작업이 아니라, 기존 codex write path를 suggestion-aware 하게 연결하는 작업이다.

## Non-Goals

- suggestion review UI
- relation suggestion flow 재설계
- approval 이후 realtime push
- AI extraction pipeline 자체 변경

## Approach

- **Reuse existing write path:** approve/modify는 가능한 한 existing codex create/update service를 호출하고, suggestion resolution은 orchestration 계층에서 감싼다.
- **Two suggestion modes:**
  - `new_entry` → create path
  - `update_entry` → target entry update path
- **Status discipline:** `rejected`는 codex write 없이 suggestion status만 갱신한다. `approved`/`modified`는 write 성공 후에만 suggestion status를 갱신한다.
- **Existing relation support stays:** `new_relation`은 현재 `codex-link-service` owner를 유지하고, generic resolver boundary에서 type별로 위임한다.
- **Atomicity:** codex write + changelog + suggestion status update는 한 transaction 경계 또는 rollback-safe sequence로 묶는다. embedding refresh는 REV-41 원칙대로 best-effort async를 유지할 수 있다.

## Steps

### 1. [ ] suggestion resolution contract와 payload parsing 정리

- **Affected files/packages:**
  - Edit: `src/core/types/codex.ts`
  - Edit: `src/features/codex/data/codex-suggestions-repository.ts`
- **Scope:**
  - `new_entry` / `update_entry` payload schema 고정
  - resolution input schema (`approved|rejected|modified`)
  - repository에 bulk-safe fields/filters 추가 (`suggestion_type`, `target_entry_id`, `resolved_at`)
- **Acceptance:**
  - suggestion type별 payload parse 경로가 명확하다
  - invalid payload는 silent skip되지 않는다
  - Completed:

### 2. [ ] entry suggestion service 구현

- **Affected files/packages:**
  - Create: `src/features/codex/services/codex-suggestion-service.ts`
  - Edit: `src/features/codex/services/codex-service.ts` or write owners as needed
- **Scope:**
  - `listPendingEntrySuggestionsForWorkForUser`
  - `resolveEntrySuggestionForWorkForUser`
  - approve:
    - `new_entry` -> create codex entry
    - `update_entry` -> patch target entry
  - modify:
    - author-edited payload 검증 후 same write path 사용
  - reject:
    - suggestion status만 변경
  - duplicate approval / already resolved guard
- **Acceptance:**
  - existing codex create/update/changelog logic를 우회하지 않는다
  - already resolved suggestion을 다시 반영하지 않는다
  - Completed:

### 3. [ ] generic resolver boundary와 action/API 연결

- **Affected files/packages:**
  - Edit: `src/features/codex/actions.ts`
  - Create or Edit: `app/api/works/[workId]/suggestions/[suggestionId]/route.ts`
- **Scope:**
  - type-based dispatch:
    - `new_relation` -> existing `codex-link-service`
    - `new_entry` / `update_entry` -> new entry suggestion service
  - list pending suggestions endpoint/action
  - standard error response
- **Acceptance:**
  - client가 suggestion type을 몰라도 동일 boundary를 호출할 수 있다
  - relation suggestion 기존 경로가 유지된다
  - Completed:

### 4. [ ] embedding/changelog/traceability side effects 점검

- **Affected files/packages:**
  - Edit: `src/features/codex/services/codex-search-service.ts`
  - Edit: `src/features/codex/services/codex-suggestion-service.ts`
  - Edit: `src/features/codex/data/codex-changelog-repository.ts` (필요 시)
- **Scope:**
  - approved/modified write에 `confirmed_by_author: true` 의미 보존
  - entry create/update 후 embedding refresh trigger
  - suggestion -> resulting codex entry traceability 유지
- **Acceptance:**
  - approval 후 codex detail/changelog는 즉시 일관되고, semantic search는 background embedding refresh 완료 후 수렴한다
  - suggestion source 추적이 남는다
  - Completed:

### 5. [ ] 테스트 + verification

- **Affected files/packages:**
  - Create: `src/features/codex/services/codex-suggestion-service.test.ts`
  - Edit: `src/features/codex/actions.test.ts`
  - Edit: `src/features/codex/services/codex-link-service.test.ts` (dispatch 회귀 보강 필요 시)
- **Scope:**
  - approve new_entry
  - approve update_entry
  - modify with edited payload
  - reject without side effects
  - already resolved / target missing / invalid payload / repository failure
- **Acceptance:**
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm test`
  - Completed:

## Acceptance Criteria (Overall)

- [ ] `new_entry`, `update_entry` suggestion approve/reject/modify backend가 동작한다.
- [ ] 승인 또는 수정 승인 시에만 codex write/changelog/embedding 갱신이 실행된다.
- [ ] 기존 `new_relation` suggestion resolution은 회귀하지 않는다.
- [ ] codex detail/changelog는 승인 직후 일관되고, semantic search는 eventual consistency로 문서화된다.
- [ ] 에러 경로와 idempotency guard가 테스트로 고정된다.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`가 통과한다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-07 | relation suggestion owner는 `codex-link-service`에 남긴다 | 이미 동작하는 흐름을 entry suggestion 때문에 재구성할 이유가 없다 |
| 2026-03-07 | entry suggestion resolution은 existing codex write path를 재사용한다 | changelog/embedding/validation 규칙을 중복 구현하지 않기 위해서다 |
| 2026-03-07 | suggestion status는 write 성공 후에만 approved/modified로 전환한다 | side effect partial failure 시 데이터 불일치를 줄이기 위해서다 |

## Risks & Open Questions

- [ ] `update_entry` payload가 partial patch인지 full replacement인지 step1에서 명확히 잠가야 한다.
- [ ] codex write와 suggestion status update를 한 transaction으로 완전히 묶기 어려우면 compensating path가 필요할 수 있다.
- [ ] existing action surface가 이미 넓어서 resolver dispatch가 과도하게 비대해질 수 있다.

## Rollback Plan

- entry suggestion resolution 경로만 비활성화하고 relation suggestion flow는 유지할 수 있다.
- write path 재사용이 문제를 만들면 generic dispatch를 끊고 entry suggestion을 pending-only 상태로 되돌릴 수 있다.
