# REV-46 extract_settings 파이프라인 (retrieval-first) Backend

**Status:** Completed
**Author:** Agent
**Created:** 2026-03-07
**Last Updated:** 2026-03-07
**Linear:** REV-46
**Parent:** REV-7
**Assigned Agent:** Codex CLI
**Depends on:** REV-45, REV-40, REV-41
**Related Spec:** `docs/revis-backend-plan.md`, `docs/ARCHITECTURE.md`, `docs/GOLDEN_PRINCIPLES.md`, `docs/RELIABILITY.md`, `docs/SECURITY.md`

## Goal

`extract_settings`를 LLM-first가 아니라 retrieval-first 파이프라인으로 구현한다. 완료 기준은 다음과 같다.

- episode text에서 후보 엔티티를 좁혀 `codex_suggestions`를 생성한다.
- LLM은 후보 정규화/속성 보강/신규 vs 기존 판정의 보조 단계로만 사용된다.
- job 완료 시 `analysis_jobs.result`에는 UI/polling에 필요한 요약만 저장되고, 승인 전까지 `codex_entries`는 변하지 않는다.

## Context

- parent `REV-7`의 최신 방향은 retrieval/rule-first + LLM assist다.
- current repo에는 다음 선행 자산이 있다:
  - `src/features/codex/data/codex-repository.ts`
  - `src/features/codex/data/codex-suggestions-repository.ts`
  - `src/features/codex/data/codex-embeddings-repository.ts`
  - `src/features/codex/services/codex-search-service.ts`
  - `src/core/ai/embedding-client.ts`
- `analysis_jobs` infra는 REV-45에서 먼저 고정한다.
- 아직 `features/analysis` 또는 `features/codex` 어디에도 extract_settings 전용 service/prompt/client contract는 없다.

## Non-Goals

- 제안 승인/거절/수정 side effect 처리
- frontend polling/review UI
- Realtime push
- 전체 manuscript를 chunk별로 모두 LLM에 재분석하는 expensive fallback

## Approach

- **Pipeline shape:**
  1. episode text boundary parse + paragraph chunking
  2. heuristic candidate extraction
  3. 기존 codex exact/hybrid search로 candidate narrowing
  4. LLM 보조 판정으로 normalized suggestion payload 생성
  5. `codex_suggestions` 저장 + `analysis_jobs.result` summary 기록
- **Feature ownership:**
  - job orchestration은 `features/analysis`
  - codex extraction logic는 `features/codex/services/codex-extraction-service.ts`
  - worker boundary가 episode reader, codex search/suggestion writer를 dependency injection으로 주입해 둘을 연결한다
- **Boundary rule:** `features/analysis`는 `features/codex`나 `features/works` 내부 파일을 직접 import하지 않는다. 필요한 read/write contract는 boundary에서 interface로 조립한다.
- **Prompt minimization:** LLM 입력에는 paragraph excerpt와 narrowed codex candidates만 넣고, 전체 work codex/raw manuscript는 넣지 않는다.
- **Determinism first:** rule-based candidate extraction이 빈 결과면 "no suggestions"로 끝낼 수 있어야 하며, 억지로 hallucinated suggestion을 만들지 않는다.
- **Persistence rule:** 승인 전 상태는 전부 `codex_suggestions.status = pending`로 저장한다.

## Steps

### 1. [x] 추출 계약과 payload schema 고정

- **Affected files/packages:**
  - Edit: `src/core/types/analysis-job.ts`
  - Edit: `src/core/types/codex.ts`
  - Create: `src/features/codex/services/codex-extraction-types.ts`
- **Scope:**
  - `extract_settings` job payload schema (`workId`, `episodeId`, optional `forceRefresh`)
  - suggestion payload schema for `new_entry` / `update_entry`
  - analysis result summary schema (`suggestionCount`, `newEntryCount`, `updateEntryCount`, `skippedCount`, `durationMs`)
  - category inference constraints and nullable fields
- **Acceptance:**
  - new_entry/update_entry payload를 unsafe JSON access 없이 parse할 수 있다
  - `analysis_jobs.result` summary shape가 문서화된다
  - Completed:

### 2. [x] candidate generation + codex narrowing 구현

- **Affected files/packages:**
  - Create: `src/features/codex/services/codex-extraction-service.ts`
  - Create: `src/features/codex/services/codex-extraction-rules.ts`
  - Create or Edit: `src/features/works/data/episodes-repository.ts` (episode text read contract 재사용 또는 owner 확인)
- **Scope:**
  - paragraph chunking
  - Korean text 기준 후보 엔티티 추출 heuristic
  - candidate별 exact name match + hybrid search lookup
  - duplicate/subsumed candidate merging
  - no-op thresholding
  - extraction service는 injected `episodeReader`, `codexLookup`, `suggestionWriter` 포트만 의존한다
- **Acceptance:**
  - 같은 문단에서 중복 후보가 폭증하지 않는다
  - codex narrowing은 existing hybrid search를 재사용한다
  - analysis feature가 codex/works feature internals를 직접 import하지 않는다
  - Completed:

### 3. [x] LLM assist adapter + prompt/caching contract 구현

- **Affected files/packages:**
  - Create: `src/core/ai/extract-settings-client.ts`
  - Create: `src/features/codex/services/codex-extraction-prompt.ts`
  - Edit: `src/core/config/env.ts` (필요 시 extraction 관련 env 추가)
- **Scope:**
  - 후보 목록에 대한 normalize/classify request
  - strict JSON response parse
  - non-429 4xx vs transient failure classification
  - prompt cache strategy 문서화:
    - 시스템 프롬프트/고정 지침 재사용
    - codex summary/candidate bundle 캐시 키
  - caching unavailable 시 graceful fallback
- **Acceptance:**
  - LLM은 narrowed candidates 없이는 호출되지 않는다
  - invalid JSON/invalid enum은 permanent fail 또는 skip로 명확히 분류된다
  - Completed:

### 4. [x] suggestion persistence + analysis result summary 연결

- **Affected files/packages:**
  - Edit: `src/features/codex/data/codex-suggestions-repository.ts`
  - Create: `src/features/analysis/services/extract-settings-job-runner.ts`
  - Edit: `src/features/analysis/services/analysis-job-dispatch.ts`
  - Create: `supabase/migrations/20260307143000_rev46_atomic_extract_settings_suggestion_replace.sql`
- **Scope:**
  - worker runner는 boundary에서 codex extraction service에 필요한 포트를 조립해 넘긴다
  - pending suggestion replacement RPC
  - duplicate rerun 시 idempotency 전략: 같은 episode의 pending `new_entry`/`update_entry` suggestion을 episode-scoped atomic replace RPC로 현재 job 결과와 교체한다
  - `analysis_jobs.result` summary update
  - `analysis_jobs` failure message redaction
- **Acceptance:**
  - rerun 시 같은 episode의 pending extract_settings suggestion이 누적되지 않는다
  - replacement write safety는 atomic replace RPC의 단일 트랜잭션 경계에 위임한다
  - job 완료 후 UI가 polling으로 소비할 최소 요약 데이터를 가진다
  - Completed:

### 5. [x] 테스트 + performance guard + verification

- **Affected files/packages:**
  - Create: `src/features/codex/services/codex-extraction-service.test.ts`
  - Create: `src/core/ai/extract-settings-client.test.ts`
  - Create: `src/features/analysis/services/extract-settings-job-runner.test.ts`
- **Scope:**
  - candidate dedupe
  - empty result path
  - exact match vs hybrid match classification
  - LLM invalid response handling
  - duplicate rerun/idempotency
  - representative latency smoke under acceptance budget
- **Acceptance:**
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm test`
  - Completed:

## Acceptance Criteria (Overall)

- [x] `extract_settings`가 retrieval-first candidate generation을 사용한다.
- [x] LLM 호출은 narrowed candidate 보조 판정으로 제한된다.
- [x] 결과는 `codex_suggestions`와 `analysis_jobs.result`에만 저장되고, 승인 전 `codex_entries`를 바꾸지 않는다.
- [x] rerun/empty-result/error path가 문서, runner/repository 테스트, atomic replace RPC 구현으로 정리된다.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`가 통과한다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-07 | retrieval-first candidate generation을 기준 구조로 채택 | latency/cost/reproducibility를 통제하기 쉽다 |
| 2026-03-07 | codex extraction logic는 codex feature가 소유하고, analysis worker는 orchestration만 담당 | feature responsibility를 유지하면서 reusable job infra를 만들기 위함 |
| 2026-03-07 | approval 전에는 `codex_entries`를 수정하지 않는다 | 반자동 신뢰 루프의 핵심 경계이기 때문이다 |
| 2026-03-07 | rerun 시 같은 episode의 pending extract_settings suggestion은 새 run 결과로 교체한다 | polling/UI에서 중복 pending suggestion이 누적되지 않도록 하기 위함 |
| 2026-03-07 | rerun 교체는 delete+insert 순차 호출이 아니라 episode-scoped atomic replace RPC로 고정한다 | 중간 failure에서도 이전 pending suggestion set을 잃지 않기 위함 |
| 2026-03-07 | overlapping rerun이 있을 때는 latest enqueued extract_settings job만 episode pending suggestion set을 쓸 수 있다 | older job이 늦게 끝나도 최신 rerun 결과를 되살아난 stale suggestion으로 덮어쓰지 않도록 하기 위함 |
| 2026-03-07 | latest-enqueued contract는 enqueue RPC와 replace RPC가 같은 episode advisory lock을 공유하고, `analysis_jobs.enqueue_order`를 source of truth로 사용해 보장한다 | stale-check 이후에 newer rerun이 enqueue되는 race window를 SQL transaction ordering으로 닫고, `created_at`의 transaction-start skew 없이 실제 enqueue 순서를 비교하기 위해서다 |

## Risks & Open Questions

- [ ] Korean candidate extraction heuristic의 precision/recall이 초기엔 거칠 수 있다.
- [ ] prompt caching을 API-native cache에 바로 의존하면 환경별 재현성이 흔들릴 수 있다.
- [ ] large episode에서 30초 budget을 지키려면 per-job chunk cap 또는 staged execution이 필요할 수 있다.

## Rollback Plan

- extraction runner만 dispatch registry에서 제거하면 job infra(REV-45)는 유지한 채 feature를 끌 수 있다.
- suggestion payload schema 변경이 문제를 일으키면 pending suggestions write를 막고, 기존 codex CRUD/검색 경로는 그대로 유지한다.
