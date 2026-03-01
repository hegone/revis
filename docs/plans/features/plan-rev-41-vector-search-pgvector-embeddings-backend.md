# REV-41 벡터 검색 — pgvector 임베딩 + 시맨틱 검색 (Backend)

**Status:** Complete
**Author:** Agent
**Created:** 2026-03-01
**Last Updated:** 2026-03-01
**Linear:** REV-41
**Parent:** REV-5
**Assigned Agent:** Codex CLI
**Depends on:** REV-40 (코덱스 CRUD 완료 후 진행)
**Related Spec:** `docs/revis-backend-plan.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`

## Goal

코덱스 설정을 시맨틱 벡터 검색할 수 있는 **임베딩 생성/갱신 파이프라인 + 하이브리드 검색 API**를 구현한다.

- OpenAI Embedding API로 `codex_embeddings` 생성/갱신
- 시맨틱(벡터 코사인 유사도) + 키워드(ILIKE) 결합 검색
- 코덱스 수정 시 임베딩 자동 갱신 (비동기)
- IVFFlat 인덱스 활용

## Context

- `codex_embeddings` 테이블은 REV-1 마이그레이션에서 생성 완료:
  ```sql
  codex_embeddings (id, codex_entry_id FK, work_id FK, text_chunk TEXT, embedding VECTOR(1536), created_at)
  -- IVFFlat cosine index (lists=100)
  ```
- pgvector 확장은 이미 활성화됨.
- REV-40에서 codex CRUD + changelog가 구현되어 있어야 임베딩 연동 가능.
- `docs/revis-backend-plan.md`에 정의된 임베딩 모델: OpenAI `text-embedding-3-small` (1536 dimensions).
- 비용: ~$0.02 / 1M tokens. 설정 50개 기준 무시 가능 수준.

## Non-Goals

- 전체 원고(episode content) 임베딩 — 이것은 모순 검출 파이프라인에서 다룸
- 실시간 스트리밍 검색 (자동완성) — MVP에서는 debounced 요청
- 임베딩 모델 선택 UI — 하드코딩
- OpenAI API 외 대체 모델 지원 — Phase 2

## Approach

- **Embedding 생성:** 코덱스 항목의 `name + description + attributes 주요 필드 + speech_samples`를 하나의 텍스트 청크로 조합 → OpenAI `text-embedding-3-small`로 임베딩 벡터 생성 → `codex_embeddings` upsert
- **검색:** 쿼리 텍스트 → 임베딩 벡터 생성 → Supabase RPC(`search_codex_entries_by_vector_for_work`, `search_codex_entries_hybrid_for_work`) 호출 → 점수 합산 정렬
- **자동 갱신:** REV-40의 codex-service에서 create/update 후 임베딩 갱신을 비동기 호출 (fire-and-forget, 에러 시 로깅만). 서버리스 특성상 best-effort이며, 누락 시 `refreshCodexEmbeddingsAction`으로 수동 재생성 가능
- **레이어 구조:**
  - `core/ai/embedding-client.ts` — OpenAI 임베딩 API 래퍼 (core에 위치: 다른 feature에서도 재사용)
  - `features/codex/data/codex-embeddings-repository.ts` — 임베딩 CRUD + RPC 검색 호출
  - `features/codex/services/codex-search-service.ts` — 텍스트 청크 준비, 하이브리드 검색 오케스트레이션
  - `features/codex/actions.ts` — 시맨틱 검색 Server Action 추가
  - `supabase/migrations/20260301222000_rev41_add_codex_embedding_search_rpc.sql` — 검색 RPC + unique index 추가
  - `supabase/migrations/20260301224500_rev41_escape_hybrid_keyword_wildcards.sql` — ILIKE wildcard escape 보강
  - `supabase/migrations/20260301233000_rev41_optimize_embedding_search_rpc.sql` — 벡터/하이브리드 검색 RPC 최적화
  - `supabase/migrations/20260301235500_rev41_hybrid_attribute_key_match.sql` — 하이브리드 검색 attributes key/value 매칭 보강
  - `supabase/migrations/20260302000000_rev41_atomic_embedding_upsert_guard.sql` — 임베딩 조건부 upsert RPC (entry revision 일치 시에만 write)
  - `supabase/migrations/20260302001500_rev41_lock_conditional_embedding_upsert.sql` — 조건부 upsert RPC에 entry row lock 추가 (동시 수정 레이스 완화)

## Steps

### 1. [x] 임베딩 관련 타입 + Zod 스키마 추가

- **Affected files:**
  - Edit: `src/core/types/codex.ts` (REV-40에서 생성된 파일에 추가)
- **Scope:**
  - `CodexEmbedding` 타입 (DB row 매핑)
  - `CodexSearchResult` 타입:
    ```typescript
    type CodexSearchResult = CodexEntry & {
      relevanceScore: number;   // 0.0 ~ 1.0
      matchSource: 'semantic' | 'keyword' | 'both';
    };
    ```
  - `semanticSearchParamsSchema`:
    ```typescript
    const semanticSearchParamsSchema = z.object({
      workId: z.string().uuid(),
      query: z.string().min(1).max(200),
      category: codexCategorySchema.optional(),
      status: codexStatusSchema.optional(),
      limit: z.number().int().min(1).max(50).default(20),
      threshold: z.number().min(0).max(1).default(0.3),
    });
    ```
- **Acceptance:**
  - 타입이 DB 스키마와 정합
  - `pnpm typecheck` 통과

### 2. [x] OpenAI 임베딩 클라이언트 구현

- **Affected files:**
  - Create: `src/core/ai/embedding-client.ts`
  - Edit: `src/core/config/env.ts` (OPENAI_API_KEY 환경 변수 검증 추가, 이미 있으면 스킵)
- **Scope:**
  - `generateEmbedding(text: string): Promise<number[]>`
    - OpenAI `text-embedding-3-small` 모델 사용 (1536 dimensions)
    - 입력 텍스트 문자 기준 8,000자 상한 적용 (8,191 token 제한의 보수적 근사)
    - 에러 핸들링: rate limit, timeout, API 에러
    - 로깅: token usage, execution time (content는 로깅 금지)
  - `generateEmbeddings(texts: string[]): Promise<number[][]>`
    - 배치 처리 (최대 100개)
  - 환경 변수: `OPENAI_API_KEY` (서버 전용, `NEXT_PUBLIC_` 접두사 없음)
- **Acceptance:**
  - API 호출 실패 시 에러를 throw (silent swallow 없음)
  - 원고/설정 콘텐츠 로깅 금지
  - `pnpm typecheck` 통과

### 3. [x] 임베딩 데이터 레이어 (Repository) 구현

- **Affected files:**
  - Create: `src/features/codex/data/codex-embeddings-repository.ts`
- **Scope:**
  - `upsertEmbeddingForEntry(client, workId, entryId, textChunk, embedding)`:
    - 기존 임베딩 존재 시 UPDATE, 없으면 INSERT
    - 한 entry당 하나의 임베딩 (1:1)
  - `deleteEmbeddingsForEntry(client, entryId)`:
    - codex_entries CASCADE로 자동 삭제되지만, 명시적 삭제도 지원
  - `vectorSearchForWork(client, workId, queryEmbedding, limit, threshold)`:
    - `search_codex_entries_by_vector_for_work` RPC 호출
  - `hybridSearchForWork(client, workId, queryEmbedding, keywordQuery, limit)`:
    - `search_codex_entries_hybrid_for_work` RPC 호출
    - 벡터 유사도 + 키워드 ILIKE 점수를 가중 합산
    - 벡터 0.7 + 키워드 0.3 가중치 (MVP)
    - FULL OUTER JOIN 기반 중복 제거
    - `%`, `_`, `\\` 입력 시 wildcard 오동작 방지를 위한 escape 처리
- **Acceptance:**
  - pgvector 연산자 `<=>` (cosine distance) 사용
  - 세션 기반 server client 전용 (RLS 활성)
  - RPC 권한 `authenticated`, `service_role` 부여
  - `pnpm typecheck` 통과

### 4. [x] 검색 서비스 구현

- **Affected files:**
  - Create: `src/features/codex/services/codex-search-service.ts`
- **Scope:**
  - `prepareTextChunk(entry: CodexEntry): string`:
    - `name + description + attributes + speech_samples`를 줄바꿈으로 직렬화
    - 문자 기준 8,000자 상한으로 truncate (보수적 token 상한 근사)
  - `generateAndStoreEmbedding(userId, workId, entryId): Promise<void>`:
    1. `codexRepo.getById(entryId)` → entry
    2. `prepareTextChunk(entry)` → text
    3. `embeddingClient.generateEmbedding(text)` → vector
    4. `embeddingsRepo.upsert(workId, entryId, text, vector)`
  - `refreshCodexEmbeddingsForWorkForUser({ workId }): Promise<ActionResult<{ refreshedCount: number }>>`:
    - 모든 entry 조회 → 일괄 임베딩 생성/갱신
    - 요청당 최대 100개 guard 적용 (초과 시 `EMBEDDING_REFRESH_LIMIT_EXCEEDED`)
    - fetch 단계에서도 `max + 1` 상한으로 초과 요청을 차단
    - 20개 단위 배치 `generateEmbeddings` 호출로 API round-trip 감소
    - write 단계는 `upsert_codex_embedding_for_entry_if_fresh` RPC로 원자적 revision 체크 후 upsert
  - `semanticSearchCodexForWorkForUser(...): Promise<ActionResult<{ entries: CodexSearchResult[] }>>`:
    1. `requireAuth` 검증
    2. `embeddingClient.generateEmbedding(query)` → queryVector
    3. `embeddingsRepo.hybridSearch(workId, queryVector, query, limit)` → results
    4. repository 결과를 `entries`로 반환
  - **REV-40 연동 (codex-service hook):**
    - codex-service의 create/update 이후 `generateAndStoreEmbedding`를 fire-and-forget으로 호출
    - 구현 방식: codex-service에서 search-service 함수를 직접 호출 (같은 feature 내 import 허용)
    - 에러 시 로깅만 — 임베딩 실패가 CRUD 트랜잭션을 방해해서는 안 됨
- **Acceptance:**
  - 임베딩 실패가 CRUD를 롤백하지 않음 (fire-and-forget, best-effort)
  - 검색 결과에 relevanceScore 포함
  - `pnpm typecheck` 통과

### 5. [x] Server Action + 검색 API 추가

- **Affected files:**
  - Edit: `src/features/codex/actions.ts` (REV-40에서 생성된 파일에 추가)
- **Scope:**
  - `semanticSearchCodexAction(params)` → `ActionResult<{ entries: CodexSearchResult[] }>`
    - Zod `safeParse` → `requireAuth` → `semanticSearchCodexForWorkForUser`
  - `refreshCodexEmbeddingsAction(workId)` → `ActionResult<{ refreshedCount: number }>`
    - 전체 work 임베딩 재생성 (수동 트리거)
    - 관리/디버깅 용도
- **Acceptance:**
  - 시맨틱 검색이 일반 키워드와 다른 결과를 반환함 (의미 유사도)
  - `pnpm typecheck` 통과

### 6. [x] 테스트 추가

- **Affected files:**
  - Create: `src/features/codex/services/codex-search-service.test.ts`
  - Create: `src/core/ai/embedding-client.test.ts`
- **Scope:**
  - **embedding-client 테스트:**
    - OpenAI API mock → 정상 벡터 반환 검증
    - 텍스트 truncate 동작 검증
    - 요청 body에 `dimensions: 1536` 포함 검증
    - API 에러 시 throw 검증
  - **search-service 테스트:**
    - `prepareTextChunk` 조합 결과 검증
    - `semanticSearch` 흐름: embedding 생성 → 벡터 검색 → 결과 포매팅
    - 임베딩 갱신 fire-and-forget: 에러 시 CRUD 영향 없음
    - 빈 결과 처리
  - **Integration (선택적):**
    - 실제 pgvector 검색 쿼리가 올바른 결과를 반환하는지 (로컬 Supabase)
- **Acceptance:**
  - 외부 API (OpenAI) 호출은 mock 처리
  - `pnpm test` 통과

### 7. [x] 검증 및 Linear 업데이트

- **Scope:**
  - `pnpm typecheck && pnpm lint && pnpm test` 통과 확인
  - Linear REV-41에 Verification 코멘트 기록
- **Acceptance:**
  - CI 게이트 통과
  - REV-40과의 연동 검증 완료

## Acceptance Criteria (Overall)

- [x] 코덱스 항목 생성/수정 시 임베딩 갱신이 자동 트리거된다 (비동기 fire-and-forget, best-effort).
- [x] 시맨틱 검색이 의미적으로 유사한 설정을 반환한다 (벡터 코사인 유사도 기반).
- [x] 하이브리드 검색이 벡터 + 키워드 결과를 합산하여 정렬한다.
- [x] 임베딩 생성 실패가 CRUD 트랜잭션에 영향을 주지 않는다.
- [x] 전체 work 임베딩 재생성은 요청당 최대 개수 제한 + 배치 호출로 서버리스 타임아웃 리스크를 완화한다.
- [x] OpenAI API 키가 서버 환경 변수로만 사용된다 (`NEXT_PUBLIC_` 접두사 없음).
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test` 모두 통과한다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-01 | 모델: OpenAI `text-embedding-3-small` (1536d) | 비용 효율적 ($0.02/1M tokens), 1536d는 기존 IVFFlat 인덱스와 호환, 한국어 지원 양호 |
| 2026-03-01 | 하이브리드 검색 가중치: 벡터 0.7 + 키워드 0.3 | 시맨틱 검색이 주 목적이므로 벡터 가중치 높게. 추후 A/B 테스트로 조정 가능 |
| 2026-03-01 | 임베딩 갱신: fire-and-forget (비동기) | CRUD 응답 속도에 영향 없어야 함. 임베딩 실패는 검색 품질만 저하시킬 뿐 핵심 기능을 방해하지 않음 |
| 2026-03-01 | Entry당 1개 임베딩 (1:1) | MVP에서는 설정 전체를 하나의 청크로. 대형 설정이 나오면 청크 분할 (Phase 2) |
| 2026-03-01 | 검색 로직을 DB RPC로 캡슐화 | TS repository에서 SQL inline 구성 대신 DB 함수로 실행 계획/권한/진화를 일원화 |
| 2026-03-01 | Hybrid ILIKE wildcard escape 추가 migration 적용 | `%`, `_` 리터럴 입력 시 과다 매칭을 방지하고 검색 의미를 보존 |
| 2026-03-01 | 전체 refresh는 100개 cap + 20개 배치 호출 | 사용자 수동 재생성의 시간/비용 급증 리스크를 낮추고 서버리스 타임아웃 가능성을 완화 |

## Risks & Open Questions

- [ ] IVFFlat `lists=100` 파라미터가 소규모 데이터셋(50개)에서 최적인지 — 50개면 flat scan이 더 빠를 수 있음. `lists` 값 조정 또는 HNSW 전환 고려
- [ ] 한국어 텍스트의 OpenAI embedding 품질 — 테스트 후 판단 필요
- [ ] OpenAI rate limit (3,500 RPM for text-embedding-3-small) — 현재 20개 배치 호출 + 100개 cap으로 완화했지만, 대규모 백필은 백그라운드 job 파이프라인으로 분리 필요
- [ ] 환경 변수 `OPENAI_API_KEY` 설정 — Vercel + 로컬 .env.local 모두 필요

## Rollback Plan

- 코드 revert로 즉시 복구
- `codex_embeddings` 데이터는 재생성 가능하므로 데이터 복구 불필요
- REV-40 codex-service의 fire-and-forget hook만 제거하면 이전 상태 복원
