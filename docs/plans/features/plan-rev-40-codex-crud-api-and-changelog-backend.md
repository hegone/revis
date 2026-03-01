# REV-40 코덱스 CRUD API + changelog 자동 기록 (Backend)

**Status:** Draft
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
- `codex_changelog` 자동 기록 (생성/수정/삭제 + 필드별 diff)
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

### 1. [ ] 카테고리 정렬 DB 마이그레이션

- **Affected files:**
  - Create: `supabase/migrations/YYYYMMDDHHMMSS_rev40_align_codex_categories.sql`
- **Scope:**
  - DB CHECK 제약의 `faction` → `organization` 변경 (Linear 이슈, 프로토타입, 백엔드 스펙 모두 `organization` 사용)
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
  - 기존 데이터가 없으므로 데이터 마이그레이션 불필요

### 2. [ ] 도메인 타입 + Zod 스키마 정의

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

### 3. [ ] 데이터 레이어 (Repository) 구현

- **Affected files:**
  - Create: `src/features/codex/data/codex-repository.ts`
  - Create: `src/features/codex/data/character-relations-repository.ts`
  - Create: `src/features/codex/data/codex-changelog-repository.ts`
  - Create: `src/features/codex/data/repository-error.ts` (또는 `features/works/data/repository-error.ts` 재사용)
- **Scope:**
  - **codex-repository.ts (CodexRepository interface + impl):**
    - `countCodexEntriesForWork(client, workId)` → number
    - `listCodexEntriesForWork(client, workId, filters?)` → CodexEntry[]
    - `getCodexEntryByIdForWork(client, workId, entryId)` → CodexEntry | null
    - `createCodexEntryForWork(client, workId, data)` → CodexEntry
    - `updateCodexEntryForWork(client, workId, entryId, data)` → CodexEntry
    - `deleteCodexEntryForWork(client, workId, entryId)` → void
    - `searchCodexEntriesByKeyword(client, workId, query, filters?)` → CodexEntry[]
      - name ILIKE + description ILIKE + attributes::text ILIKE 조합
    - 필터: category, status, sort (name, created_at, updated_at, first_episode)
  - **character-relations-repository.ts:**
    - `listRelationsForWork(client, workId)` → CharacterRelation[]
    - `listRelationsForCharacter(client, workId, characterId)` → CharacterRelation[]
    - `createRelationForWork(client, workId, data)` → CharacterRelation
    - `updateRelationForWork(client, workId, relationId, data)` → CharacterRelation
    - `deleteRelationForWork(client, workId, relationId)` → void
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

### 4. [ ] 서비스 레이어 (비즈니스 로직) 구현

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
      3. changelog 기록: `{ change_type: 'archived', old_value: entry }`
        - 참고: CASCADE 삭제이므로 changelog도 함께 삭제됨. 삭제 이력이 필요하면 soft delete 고려. MVP에서는 hard delete + CASCADE.
    - `searchCodexEntriesForUser(userId, workId, query, filters)` — auth → repo.search
  - **Character relations:**
    - `listRelationsForUser(userId, workId, characterId?)` — auth → repo.list
    - `createRelationForUser(userId, workId, data)`:
      1. character_a_id, character_b_id 모두 해당 work 소속 codex_entries인지 검증
      2. 두 ID가 같지 않은지 검증 (DB CHECK도 있지만 서비스 레이어에서도 방어)
      3. `repo.create()`
    - `updateRelationForUser(...)`, `deleteRelationForUser(...)`
  - **Changelog 조회:**
    - `getChangelogForEntry(userId, workId, entryId)` — auth → repo.listChangelog
    - `getRecentChangesForWork(userId, workId)` — auth → repo.listRecentChangelog
  - **Plan limit:**
    - `getUserPlanForUser(userId)` — `features/works/data/works-repository.ts`의 `getUserPlanById` 재사용
      - 참고: cross-feature import 금지이므로, `core/config/plan-limits.ts`의 `PLAN_LIMITS` 상수만 참조하고, plan 조회는 자체 repository 함수로 구현하거나 `core/` 레벨로 승격
    - **결정 필요:** `getUserPlan` 함수를 `core/auth/` 또는 `core/db/`로 승격할지, 아니면 codex-service에서 직접 users 테이블 조회할지
- **Acceptance:**
  - Plan limit 초과 시 `PLAN_LIMIT_EXCEEDED` 에러 반환
  - CUD 작업마다 changelog 자동 기록됨
  - 관계 생성 시 양쪽 캐릭터 존재 및 work 소속 검증됨
  - `pnpm typecheck` 통과

### 5. [ ] Server Actions 구현 (경계 레이어)

- **Affected files:**
  - Create: `src/features/codex/actions.ts`
- **Scope:**
  - 각 Action: Zod `safeParse` → `requireAuth()` → service 호출 → `ActionResult<T>` 반환
  - **Codex Entry Actions:**
    - `listCodexEntriesAction(workId, filters?)` → `ActionResult<CodexEntry[]>`
    - `getCodexEntryAction(workId, entryId)` → `ActionResult<CodexEntry>`
    - `createCodexEntryAction(data)` → `ActionResult<CodexEntry>`
    - `updateCodexEntryAction(data)` → `ActionResult<CodexEntry>`
    - `deleteCodexEntryAction(workId, entryId)` → `ActionResult<void>`
    - `searchCodexEntriesAction(workId, query, filters?)` → `ActionResult<CodexEntry[]>`
  - **Changelog Actions:**
    - `getCodexChangelogAction(workId, entryId)` → `ActionResult<CodexChangelog[]>`
    - `getRecentChangesAction(workId)` → `ActionResult<CodexChangelog[]>`
  - **Character Relation Actions:**
    - `listCharacterRelationsAction(workId, characterId?)` → `ActionResult<CharacterRelation[]>`
    - `createCharacterRelationAction(data)` → `ActionResult<CharacterRelation>`
    - `updateCharacterRelationAction(data)` → `ActionResult<CharacterRelation>`
    - `deleteCharacterRelationAction(workId, relationId)` → `ActionResult<void>`
  - 에러 코드 분류:
    - Zod 검증 실패 → `VALIDATION_ERROR`
    - 인증 실패 → `UNAUTHORIZED`
    - 리소스 미존재 → `NOT_FOUND`
    - 플랜 한도 → `PLAN_LIMIT_EXCEEDED`
- **Acceptance:**
  - 클라이언트 컴포넌트가 `data/`나 `services/`를 직접 import하지 않아도 되는 경계 완성
  - 모든 Action에 `'use server'` 선언
  - `pnpm typecheck` 통과

### 6. [ ] 테스트 추가 (에러 경로 포함)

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
    - changelog 자동 기록 검증 (create 시 1건, update 시 변경 필드 수만큼, delete 시 1건)
    - 관계 생성 시 같은 캐릭터 ID → 에러
    - 관계 생성 시 다른 work 소속 캐릭터 → 에러
  - **Actions 테스트:**
    - 인증 미존재 시 `UNAUTHORIZED`
    - Zod 검증 실패 시 적절한 에러
    - 정상 CRUD 흐름
- **Acceptance:**
  - happy-path만이 아닌 에러/엣지 케이스 포함
  - `pnpm test` 통과

### 7. [ ] 검증 및 Linear 업데이트

- **Scope:**
  - `pnpm typecheck && pnpm lint && pnpm test` 통과 확인
  - `pnpm db:generate` 후 generated types 반영 확인
  - Linear REV-40에 Verification 코멘트 기록
- **Acceptance:**
  - CI 게이트 통과
  - Decision Log 업데이트 완료

## Acceptance Criteria (Overall)

- [ ] `codex_entries` CRUD Server Actions가 동작하며 입력은 Zod로 검증된다.
- [ ] 카테고리별 `attributes` JSONB가 해당 카테고리 스키마로 검증된다.
- [ ] `character_relations` CRUD가 자기 참조(a=b)를 거부한다.
- [ ] CUD 작업마다 `codex_changelog`에 자동 기록된다 (생성 1건, 수정은 변경 필드 수, 삭제 1건).
- [ ] Free 플랜에서 설정 생성이 50개로 제한된다 (초과 시 `PLAN_LIMIT_EXCEEDED`).
- [ ] 키워드 검색이 name + description + attributes 텍스트에서 동작한다.
- [ ] RLS로 타 사용자 데이터 접근이 차단된다.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` 모두 통과한다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-01 | DB 카테고리 `faction` → `organization` 마이그레이션 | Linear 이슈, 프로토타입, 백엔드 스펙 모두 `organization` 사용. 한국 UX 용어 '조직'과 일치. |
| | `getUserPlan` 함수 처리 방식 | **결정 필요:** `core/` 승격 vs codex-service 자체 구현. works-service에도 동일 함수 존재. |
| | 삭제 전략: hard delete + CASCADE | MVP에서는 설정 삭제 시 관련 changelog/relations/embeddings 모두 CASCADE. soft delete는 Phase 2 고려. |
| | attributes 검증 수준: permissive | 카테고리별 필드는 optional로 느슨하게 검증. `passthrough()`로 추가 필드 허용. 엄격 검증은 Phase 2. |

## Risks & Open Questions

- [ ] `getUserPlan` cross-feature 참조 문제 — `core/` 승격이 가장 깔끔하나 변경 범위 확인 필요
- [ ] 삭제 시 CASCADE로 changelog까지 날아감 — 삭제 이력 보존이 필요하면 soft delete 또는 별도 테이블 고려
- [ ] `attributes` JSONB의 카테고리별 검증 깊이 — MVP에서는 loose, 추후 strict하게 강화 가능
- [ ] `codex_changelog` RLS가 2-hop join (changelog → entries → works) — 대량 조회 시 성능 확인 필요

## Rollback Plan

- 코드(Actions/Service/Repository/Types) revert로 즉시 복구
- 카테고리 마이그레이션은 역방향 마이그레이션으로 `organization` → `faction` 복원
- 기존 데이터가 없으므로 데이터 복구 불필요
