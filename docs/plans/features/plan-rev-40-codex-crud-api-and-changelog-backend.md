# REV-40 코덱스 CRUD API + changelog 자동 기록 (Backend)

**Status:** Completed (verification complete, follow-up risks tracked)
**Author:** Agent
**Created:** 2026-03-01
**Last Updated:** 2026-03-01
**Linear:** REV-40
**Parent:** REV-5
**Assigned Agent:** Codex CLI
**Related Spec:** `docs/revis-backend-plan.md`, `docs/ARCHITECTURE.md`, `docs/GOLDEN_PRINCIPLES.md`, `docs/SECURITY.md`
**Design Reference:** `docs/design/revis-codex.jsx` (data model / sample data only)

## Goal

코덱스(설정 DB) CRUD를 위한 **전체 백엔드 스택**(Types → Data → Services → Server Actions)을 구현한다.

- `codex_entries` CRUD + 카테고리별 `attributes` JSONB Zod 검증
- `character_relations` CRUD (자기 참조 방지)
- `codex_changelog` 자동 기록 (생성/수정 + 필드별 diff)
- Free 플랜 50개 설정 제한 적용
- 키워드 검색 (텍스트 기반)

## Context

- DB 스키마는 `REV-1`에서 이미 생성됨: `codex_entries`, `character_relations`, `codex_changelog`, `codex_embeddings`, `codex_suggestions` 테이블 + RLS 정책 + 인덱스 포함.
- 인증 경계는 `REV-2`에서 구현됨: `requireAuth()`, `requireAuthWithClient()`, 세션 기반 Supabase 클라이언트.
- `features/works/` 패턴(Repository → Service → Actions)이 레퍼런스로 존재함.
- `PLAN_LIMITS` (`core/config/plan-limits.ts`)에 `maxCodexEntries: 50` (free) 이미 정의됨.

## Non-Goals

- UI 구현 — REV-38
- 벡터 검색 / 임베딩 — REV-41
- AI 설정 추출 (codex_suggestions) — 별도 이슈
- 에디터 사이드바 연동 — REV-39

## Approach

- **레이어링:** `Types → Data → Services → Actions(Server)` 순서로 구현 (ARCHITECTURE.md 준수)
- **경계 검증:** Server Actions에서 입력을 Zod `safeParse`로 검증, 실패 시 표준 에러 객체 반환
- **인증/권한:** Server Actions에서 `requireAuth()` + 세션 기반 Supabase 클라이언트(RLS 2차 방어)
- **changelog 자동 기록:** Service 레이어에서 CUD 작업 시 자동으로 `codex_changelog` INSERT
- **패턴 준수:** `features/works/` 코드를 레퍼런스로 동일 패턴 적용

## DB Schema Reference

기존 테이블 (REV-1 migration에서 생성 완료):

```sql
-- codex_entries
codex_entries (
  id UUID PK, work_id UUID FK→works, category TEXT CHECK(...),
  name TEXT NOT NULL, description TEXT, attributes JSONB DEFAULT '{}',
  speech_samples TEXT[] DEFAULT '{}', status TEXT DEFAULT 'confirmed' CHECK('confirmed','draft'),
  first_episode INT, last_episode INT, created_at, updated_at
)
-- Indexes: idx_codex_work_category, idx_codex_work_name

-- character_relations
character_relations (
  id UUID PK, work_id UUID FK→works,
  character_a_id UUID FK→codex_entries, character_b_id UUID FK→codex_entries,
  relation_type TEXT NOT NULL, description TEXT,
  start_episode INT, end_episode INT, created_at, updated_at,
  CHECK (character_a_id <> character_b_id)
)

-- codex_changelog
codex_changelog (
  id UUID PK, codex_entry_id UUID FK→codex_entries,
  episode_id UUID FK→episodes (nullable),
  change_type TEXT CHECK('created','updated','archived'),
  field_name TEXT, old_value JSONB, new_value JSONB,
  confirmed_by_author BOOLEAN DEFAULT false, created_at
)
-- Index: idx_codex_changelog_entry_created_at
```

RLS: 모든 테이블에 `works.user_id = auth.uid()` 소유권 체인 정책 적용됨.

## Steps

### 1. [x] 카테고리 + 검색 RPC + 동시성 가드 DB 마이그레이션

- **Affected files:**
  - Create: `supabase/migrations/20260301185508_rev40_align_codex_categories.sql`
  - Create: `supabase/migrations/20260301194000_rev40_add_codex_search_rpc.sql`
  - Create: `supabase/migrations/20260301201500_rev40_harden_codex_search_rpc_execute.sql`
  - Create: `supabase/migrations/20260301213000_rev40_enforce_free_plan_codex_entry_limit.sql`
  - Create: `supabase/migrations/20260301214000_rev40_add_codex_search_limit.sql`
- **Scope:**
  - DB CHECK 제약의 `faction` → `organization` 변경 (기존 `faction` 데이터는 사전 backfill)
  - 키워드 검색 RPC `search_codex_entries_for_work` 추가 (`name/description/attributes::text` ILIKE + 정렬/필터)
  - 검색 RPC 결과 상한(`input_limit`, max 200) 추가
  - RPC 실행 권한 명시 (`PUBLIC` revoke, `authenticated`/`service_role` execute grant)
  - free 플랜 codex 개수 제한을 DB 트리거로 원자적 강제(동시성 레이스 방지)
  - `event` → `event` 유지
  - `custom` → `custom` 유지
  - 최종 카테고리: `character | place | item | skill | organization | event | custom`
- **SQL:**
  ```sql
  ALTER TABLE public.codex_entries
    DROP CONSTRAINT codex_entries_category_check,
    ADD CONSTRAINT codex_entries_category_check
      CHECK (category IN ('character','place','item','skill','organization','event','custom'));
  ```
- **Acceptance:**
  - `pnpm db:migrate` 성공
  - `pnpm db:generate` 후 generated types에 반영
  - 검색 RPC/권한/상한 마이그레이션이 dev/staging/prod에 모두 반영됨
  - free 플랜 동시 생성 시 DB 레벨에서 50개 상한이 유지됨

### 2. [x] 도메인 타입 + Zod 스키마 정의

- **Affected files:**
  - Create: `src/core/types/codex.ts`
- **Scope:**
  - `CodexCategory` union type + Zod schema: `'character' | 'place' | 'item' | 'skill' | 'organization' | 'event' | 'custom'`
  - `CodexStatus` union type + Zod schema: `'confirmed' | 'draft'`
  - `CodexChangeType` union type: `'created' | 'updated' | 'archived'`
  - `CodexEntry` type + Zod parse schema (DB row → domain object)
  - `CharacterRelation` type + Zod parse schema
  - `CodexChangelog` type + Zod parse schema
  - 카테고리별 `attributes` Zod schemas:
    - `characterAttributesSchema`: appearance, age, personality, affiliation, grade, gradeHistory, skills
    - `placeAttributesSchema`: location, feature, atmosphere
    - `itemAttributesSchema`: grade, ability, origin, sideEffect
    - `skillAttributesSchema`: user, effect, condition, cooldown
    - `organizationAttributesSchema`: leader, scale, feature, base
    - `eventAttributesSchema`, `customAttributesSchema` (loose)
  - Server Actions 입력 스키마:
    - `createCodexEntrySchema` (name 필수, category 필수, 나머지 optional)
    - `updateCodexEntrySchema` (name, description, attributes, speech_samples, status, first_episode, last_episode 모두 optional)
    - `createCharacterRelationSchema` (character_a_id, character_b_id, relation_type 필수)
    - `updateCharacterRelationSchema`
    - `codexSearchParamsSchema` (query string, category filter, status filter, sort)
  - 카테고리별 `attributes` discriminated union:
    ```typescript
    const codexAttributesSchema = z.discriminatedUnion('_category', [
      z.object({ _category: z.literal('character'), ...characterFields }),
      z.object({ _category: z.literal('place'), ...placeFields }),
      // ...
    ]);
    ```
    또는 카테고리 파라미터를 받아 해당 스키마로 validate하는 함수 패턴.
- **Acceptance:**
  - 모든 외부 입력 경계에서 `safeParse` 가능한 스키마 준비됨
  - `as CodexCategory` 등 unsafe cast 없음
  - `pnpm typecheck` 통과

### 3. [x] 데이터 레이어 (Repository) 구현

- **Affected files:**
  - Create: `src/features/codex/data/codex-repository.ts`
  - Create: `src/features/codex/data/character-relations-repository.ts`
  - Create: `src/features/codex/data/codex-changelog-repository.ts`
  - Create: `src/core/db/repository-error.ts`
  - Create: `src/core/db/create-repository-error.ts`
  - Create: `src/core/db/users-repository.ts`
- **Scope:**
  - **codex-repository.ts (CodexRepository interface + impl):**
    - `countCodexEntriesForWork(client, workId)` → number
    - `listCodexEntriesForWork(client, workId, filters?)` → CodexEntry[]
    - `getCodexEntryByIdForWork(client, workId, entryId)` → CodexEntry | null
    - `createCodexEntryForWork(client, workId, data)` → CodexEntry
    - `updateCodexEntryForWork(client, workId, entryId, data)` → CodexEntry
    - `deleteCodexEntryForWork(client, workId, entryId)` → void
    - `searchCodexEntriesByKeyword(client, workId, query, filters?)` → CodexEntry[]
      - Postgres RPC(`search_codex_entries_for_work`)로 name ILIKE + description ILIKE + attributes::text ILIKE 조합
    - 필터: category, status, sort (name, created_at, updated_at, first_episode)
  - **character-relations-repository.ts:**
    - `listRelationsForWork(client, workId)` → CharacterRelation[]
    - `listRelationsForCharacter(client, workId, characterId)` → CharacterRelation[]
    - `createRelationForWork(client, workId, data)` → CharacterRelation
    - `updateRelationForWork(client, workId, relationId, data)` → CharacterRelation | null
    - `deleteRelationForWork(client, workId, relationId)` → boolean
      - `false`는 서비스 레이어에서 `NOT_FOUND`로 매핑
  - **codex-changelog-repository.ts:**
    - `createChangelogEntry(client, data)` → CodexChangelog
    - `listChangelogForEntry(client, entryId, limit?)` → CodexChangelog[]
    - `listRecentChangelogForWork(client, workId, limit?)` → CodexChangelog[]
  - Supabase 쿼리 결과 nullable 체크 + typed error 매핑
  - RLS 의존 — 세션 기반 server client 전용
- **Acceptance:**
  - DB 에러 silent swallow 없음 (throw 또는 typed error)
  - 세션 기반 server client만 사용 (service role 금지)
  - `pnpm typecheck` 통과

### 4. [x] 서비스 레이어 (비즈니스 로직) 구현

- **Affected files:**
  - Create: `src/features/codex/services/codex-service.ts`
- **Scope:**
  - **CRUD with business rules:**
    - `listCodexEntriesForUser(userId, workId, filters)` — auth check → repo.list
    - `getCodexEntryForUser(userId, workId, entryId)` — auth check → repo.get
    - `createCodexEntryForUser(userId, workId, data)`:
      1. `getUserPlan()` → `PLAN_LIMITS[plan].maxCodexEntries` 체크
      2. `countCodexEntriesForWork()` ≥ limit → `PLAN_LIMIT_EXCEEDED` 에러
      3. `repo.create()` → entry
      4. changelog 기록: `{ change_type: 'created', field_name: null, old_value: null, new_value: entry }`
    - `updateCodexEntryForUser(userId, workId, entryId, data)`:
      1. `repo.get()` → 현재 값
      2. 변경된 필드 diff 계산
      3. `repo.update()` → updated entry
      4. 변경된 각 필드마다 changelog 기록: `{ change_type: 'updated', field_name, old_value, new_value }`
    - `deleteCodexEntryForUser(userId, workId, entryId)`:
      1. `repo.get()` → 현재 값
      2. `repo.delete()` (CASCADE로 relations, changelog, embeddings 자동 삭제)
      3. (MVP) hard delete + CASCADE 선택으로 삭제 이벤트는 changelog에 기록하지 않음
    - `searchCodexEntriesForUser(userId, workId, query, filters)` — auth → repo.search
  - **Character relations:**
    - `listRelationsForUser(userId, workId, characterId?)` — auth → repo.list
    - `createRelationForUser(userId, workId, data)`:
      1. character_a_id, character_b_id 모두 해당 work 소속 codex_entries인지 검증
      2. 두 엔트리의 category가 모두 `character`인지 검증
      3. 두 ID가 같지 않은지 검증 (DB CHECK도 있지만 서비스 레이어에서도 방어)
      4. `repo.create()`
    - `updateRelationForUser(...)`, `deleteRelationForUser(...)`
      - relation 미존재 시 `NOT_FOUND` 반환
  - **Changelog 조회:**
    - `getChangelogForEntry(userId, workId, entryId)` — auth → repo.listChangelog
    - `getRecentChangesForWork(userId, workId)` — auth → repo.listRecentChangelog
  - **Plan limit:**
    - `getUserPlanForUser(userId)` — `features/works/data/works-repository.ts`의 `getUserPlanById` 재사용
      - 참고: cross-feature import 금지이므로, `core/config/plan-limits.ts`의 `PLAN_LIMITS` 상수만 참조하고, plan 조회는 자체 repository 함수로 구현하거나 `core/` 레벨로 승격
    - **결정 필요:** `getUserPlan` 함수를 `core/auth/` 또는 `core/db/`로 승격할지, 아니면 codex-service에서 직접 users 테이블 조회할지
- **Acceptance:**
  - Plan limit 초과 시 `PLAN_LIMIT_EXCEEDED` 에러 반환
  - create/update 작업마다 changelog 자동 기록됨 (delete는 hard delete + CASCADE로 미기록)
  - 관계 생성 시 양쪽 캐릭터 존재 및 work 소속 검증됨
  - `pnpm typecheck` 통과

### 5. [x] Server Actions 구현 (경계 레이어)

- **Affected files:**
  - Create: `src/features/codex/actions.ts`
- **Scope:**
  - 각 Action: `input: unknown` 객체를 받아 Zod `safeParse` → `requireAuth()` → service 호출 → `ActionResult<{ ... }>` 반환
  - **Codex Entry Actions:**
    - `listCodexEntriesAction(input)` → `ActionResult<{ entries: CodexEntry[] }>`
    - `getCodexEntryAction(input)` → `ActionResult<{ entry: CodexEntry }>`
    - `createCodexEntryAction(input)` → `ActionResult<{ entry: CodexEntry }>`
    - `updateCodexEntryAction(input)` → `ActionResult<{ entry: CodexEntry }>`
    - `deleteCodexEntryAction(input)` → `ActionResult<{ deleted: true }>`
    - `searchCodexEntriesAction(input)` → `ActionResult<{ entries: CodexEntry[] }>`
  - **Changelog Actions:**
    - `getCodexChangelogAction(input)` → `ActionResult<{ changelog: CodexChangelog[] }>`
    - `getRecentCodexChangesAction(input)` → `ActionResult<{ changelog: CodexChangelog[] }>`
  - **Character Relation Actions:**
    - `listCharacterRelationsAction(input)` → `ActionResult<{ relations: CharacterRelation[] }>`
    - `createCharacterRelationAction(input)` → `ActionResult<{ relation: CharacterRelation }>`
    - `updateCharacterRelationAction(input)` → `ActionResult<{ relation: CharacterRelation }>`
    - `deleteCharacterRelationAction(input)` → `ActionResult<{ deleted: true }>`
  - 에러 코드 분류:
    - Zod 검증 실패 → `VALIDATION_ERROR`
    - 인증 실패 → `UNAUTHORIZED`
    - 리소스 미존재 → `NOT_FOUND`
    - 플랜 한도 → `PLAN_LIMIT_EXCEEDED`
- **Acceptance:**
  - 클라이언트 컴포넌트가 `data/`나 `services/`를 직접 import하지 않아도 되는 경계 완성
  - 모든 Action에 `'use server'` 선언
  - `pnpm typecheck` 통과

### 6. [x] 테스트 추가 (에러 경로 포함)

- **Affected files:**
  - Create: `src/features/codex/actions.test.ts`
  - Create: `src/features/codex/services/codex-service.test.ts`
  - Create: `src/core/types/codex.test.ts` (Zod 스키마 테스트)
- **Scope:**
  - **Zod 스키마 테스트:**
    - 유효한 입력 parse 성공
    - 필수 필드 누락 시 실패
    - category enum 범위 외 값 거부
    - 카테고리별 attributes 검증 (character에 skill 전용 필드만 넣으면?)
  - **서비스 테스트:**
    - Free 플랜 50개 제한 초과 시 `PLAN_LIMIT_EXCEEDED`
    - 존재하지 않는 entry 수정/삭제 시 `NOT_FOUND`
    - changelog 자동 기록 검증 (create 시 1건, update 시 변경 필드 수만큼)
    - 관계 생성 시 같은 캐릭터 ID → 에러
    - 관계 생성 시 다른 work 소속 캐릭터 → 에러
  - **Actions 테스트:**
    - 인증 미존재 시 `UNAUTHORIZED`
    - Zod 검증 실패 시 적절한 에러
    - 정상 CRUD 흐름
- **Acceptance:**
  - happy-path만이 아닌 에러/엣지 케이스 포함
  - `pnpm test` 통과

### 7. [x] 검증 및 Linear 업데이트

- **Scope:**
  - `pnpm typecheck && pnpm lint && pnpm test` 통과 확인
  - `pnpm db:generate` 후 generated types 반영 확인
  - Linear REV-40에 Verification 코멘트 기록
- **Acceptance:**
  - CI 게이트 통과
  - Decision Log 업데이트 완료

## Acceptance Criteria (Overall)

- [x] `codex_entries` CRUD Server Actions가 동작하며 입력은 Zod로 검증된다.
- [x] 카테고리별 `attributes` JSONB가 해당 카테고리 스키마로 검증된다.
- [x] `character_relations` CRUD가 자기 참조(a=b)를 거부한다.
- [x] create/update 작업마다 `codex_changelog`에 자동 기록된다 (생성 1건, 수정은 변경 필드 수).
- [x] Free 플랜에서 설정 생성이 50개로 제한된다 (초과 시 `PLAN_LIMIT_EXCEEDED`).
- [x] 키워드 검색이 name + description + attributes 텍스트에서 동작한다.
- [x] RLS로 타 사용자 데이터 접근이 차단된다.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test` 모두 통과한다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-01 | DB 카테고리 `faction` → `organization` 마이그레이션 | Linear 이슈, 프로토타입, 백엔드 스펙 모두 `organization` 사용. 한국 UX 용어 '조직'과 일치. |
| 2026-03-01 | `getUserPlan` 함수는 `core/db/users-repository.ts`로 승격 | Codex/Works 양쪽에서 필요하고 cross-feature import를 피하기 위해 `core/`로 공유. |
| 2026-03-01 | 삭제 changelog는 기록하지 않음 | hard delete + CASCADE 선택으로 삭제 이력은 남지 않음 (옵션 1). |
| | 삭제 전략: hard delete + CASCADE | MVP에서는 설정 삭제 시 관련 changelog/relations/embeddings 모두 CASCADE. soft delete는 Phase 2 고려. |
| | attributes 검증 수준: permissive | 카테고리별 필드는 optional로 느슨하게 검증. `passthrough()`로 추가 필드 허용. 엄격 검증은 Phase 2. |
| 2026-03-01 | 키워드 검색은 SQL RPC로 구현 | in-memory filtering 대신 DB에서 `name/description/attributes::text` ILIKE 검색을 수행해 대량 데이터 스캔 부담을 줄인다. |
| 2026-03-01 | character relation 저장소는 nullable/boolean 계약 사용 | 수정/삭제 시 미존재 자원을 서비스 레이어에서 일관되게 `NOT_FOUND`로 매핑하기 위해 `CharacterRelation \| null`, `boolean`을 채택한다. |
| 2026-03-01 | `character_relations`는 character 카테고리만 허용 | 관계 도메인 의미를 명확히 하고 UI/서비스 계약을 일치시키기 위해 양쪽 엔트리 category를 서비스 레이어에서 검증한다. |
| 2026-03-01 | changelog 기록은 best-effort | CRUD 성공을 changelog insert 실패로 롤백하지 않기 위해 기록 실패는 warn 로그로 남기고 주 작업 결과는 성공으로 반환한다. |
| 2026-03-01 | changelog `field_name`은 snake_case로 통일 | API/DB 소비자 간 명세 불일치를 줄이기 위해 `speech_samples`, `first_episode` 등 DB 컬럼 네이밍을 기준으로 기록한다. |
| 2026-03-01 | 검색 RPC 실행 권한을 명시적으로 제한 | 함수 실행을 `authenticated`/`service_role`로 제한하고 `PUBLIC` 권한을 제거해 최소 권한 원칙을 유지한다. |
| 2026-03-01 | free 플랜 codex 상한을 DB 트리거로 강제 | 앱 레벨 count→insert 레이스를 제거하기 위해 insert 시점에 `works` row lock + count 검증으로 원자적 제한을 보장한다. |
| 2026-03-01 | 검색 RPC에 결과 상한(limit) 추가 | 대량 work에서 검색 1회당 반환량을 제한해 응답/메모리 리스크를 줄이고 기본값 100, 최대 200으로 고정한다. |

## Risks & Open Questions

- [x] `getUserPlan` cross-feature 참조 문제 — `core/` 승격으로 해결
- [x] 삭제 시 CASCADE로 changelog까지 날아감 — MVP에서는 삭제 이력 미보존(옵션 1)
- [ ] `attributes` JSONB의 카테고리별 검증 깊이 — MVP에서는 loose, 추후 strict하게 강화 가능
- [ ] `codex_changelog` RLS가 2-hop join (changelog → entries → works) — 대량 조회 시 성능 확인 필요
- [ ] 검색 RPC `%...% ILIKE` (`attributes::text`)는 데이터 증가 시 성능 저하 가능 — 필요 시 `pg_trgm` 인덱스 추가 검토
- [ ] changelog best-effort 실패 관측성 강화 필요 — `codex_service.changelog.best_effort_failed` 기반 알림/지표 연결

## Rollback Plan

- 코드(Actions/Service/Repository/Types) revert로 즉시 복구
- 카테고리 마이그레이션은 역방향 마이그레이션으로 `organization` → `faction` 복원
- 기존 데이터가 없으므로 데이터 복구 불필요
