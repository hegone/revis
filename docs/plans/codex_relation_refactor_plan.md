# 관계 중심 코덱스 전환 상세 실행 계획서

## 1. 목표

이번 작업의 목표는 현재 코드베이스를 "범용 링크 기능이 추가된 코덱스" 상태에서 "관계 중심 코덱스" 상태로 실제 전환하는 것이다. 핵심은 다음 6가지다.

1. `codex_entry_links`를 유일한 관계 소스 오브 트루스로 만든다.
2. 관계성 있는 필드를 엔트리 `attributes`에서 걷어내고 구조화된 링크로 옮긴다.
3. 링크를 자유 텍스트가 아니라 프리셋 기반 관계 모델로 바꾼다.
4. 링크에 `숙련도`, `직책`, `획득 위치` 같은 관계 메타데이터를 담을 수 있게 만든다.
5. 링크 생성 흐름 안에서 대상 엔트리를 즉석 생성하고 바로 연결할 수 있게 만든다.
6. 검색이 엔트리 본문뿐 아니라 관계 문맥까지 반영하도록 만든다.

이 작업은 장기적으로 조직도/관계도/노드-엣지 그래프 페이지의 기반이 된다. 이번 범위에서는 그래프 UI 자체는 만들지 않지만, 그래프 UI를 바로 얹을 수 있는 데이터 구조까지는 정리한다.

### 1.1 2026-03-03 업데이트 (레거시 제거 결정)

초기 계획은 레거시 호환(예: `link_type` fallback, `character_relations` 점진 제거)을 전제로 했지만,
이번 작업군에서는 **레거시를 유지하지 않기로 결정**한다.

- 관계 SoT는 `codex_entry_links` 단 하나
- `preset_key`는 **필수**(NOT NULL), 라벨은 프리셋 레지스트리에서 계산
- `link_type` 컬럼 및 `character_relations` 테이블은 제거
- `attributes`에 남아 있던 관계성 필드(예: affiliation/skills/user/leader/holder)는 정리 대상

---

## 2. 현재 코드베이스에서 확인된 문제점

아래는 반드시 해결해야 하는 현재 문제다. 파일 경로 기준으로 구체적으로 적는다.

### 2.1 관계 소스 오브 트루스가 2개다

- `app/(auth)/codex/[workId]/page.tsx`
  - `listCharacterRelationsForWorkForUser(...)`와 `codexEntryLinksRepository.listForWork(...)`를 동시에 읽는다.
- `src/features/codex/ui/components/codex-page-content.tsx`
  - `initialRelations`와 `initialEntryLinks`를 둘 다 상태로 가진다.
- `src/features/codex/ui/components/character-card-grid.tsx`
  - 관계 수 계산이 여전히 `CharacterRelation[]` 기반이다.
- `src/features/codex/ui/components/character-card.tsx`
  - 카드의 관계 수가 `relations.length`에 의존한다.
- `src/features/codex/actions.ts`
  - `character_relations` 관련 action이 살아 있고, `codex_entry_links` action도 별도로 존재한다.
- `src/features/codex/data/character-relations-repository.ts`
  - 아직 런타임 레벨에서 사용 중이다.

이 상태를 유지하면 시간이 갈수록 `character_relations`와 `codex_entry_links`가 서로 다른 진실을 갖게 된다.

### 2.2 속성 스키마와 UI가 충돌한다

- `src/features/codex/ui/codex-constants.ts`
  - `character.appearance`, `character.personality`, `character.affiliation`을 pill 입력으로 다룬다.
- `src/core/types/codex.ts`
  - `appearance`, `personality`, `affiliation`을 `string`으로 검증한다.
- `src/features/codex/services/codex-service.ts`
  - `updateCodexEntryForWorkForUser(...)`에서 `safeParseCodexAttributes(...)`로 저장 전 검증을 수행한다.

즉 화면에서는 배열로 편집되는데 저장 시 검증에서 깨질 수 있다.

### 2.3 관계성 있는 값이 아직 `attributes` 안에 남아 있다

아래 값들은 본질적으로 관계인데 아직 엔트리 속성으로도 편집된다.

- `character.affiliation`
- `character.skills`
- `skill.user`
- `organization.leader`
- `faction.leader`
- `title.holder`

이 값들을 `attributes`에 계속 두면 링크와 중복 저장이 발생한다.

### 2.4 링크 모델이 아직 너무 얕다

- `src/core/types/codex.ts`
  - `CodexEntryLink`에 `linkType`, `description`, `startEpisode`, `endEpisode`만 있다.
- `supabase/migrations/20260302124530_rev38_create_codex_entry_links.sql`
  - `codex_entry_links`에도 구조화된 관계 메타 필드가 없다.
- `src/features/codex/ui/components/entry-link-form.tsx`
  - 프리셋이 단순 문자열 배열(`LINK_TYPE_PRESETS`)이다.
- `src/features/codex/services/codex-link-service.ts`
  - 카테고리 쌍에 대한 유효성 검증이 없다.

현재 구조로는 다음 같은 관계를 표현할 수 없다.

- `홍길동 -(보유 스킬 {숙련도: 상})-> 비월참`
- `홍길동 -(소속 {직책: 두목})-> 활빈당`
- `비월참 -(획득 위치)-> 흑룡 던전`
- `공작 -(보유자)-> 홍길동`

### 2.5 Quick create UX가 아직 실제 흐름에 연결되지 않았다

- `src/features/codex/ui/components/quick-create-modal.tsx`
  - 컴포넌트는 존재하지만 참조처가 없다.
- 같은 파일 내부에서 생성 성공 후 `router.push(...)`로 상세 페이지로 이동한다.

즉, 링크 생성 중 없는 대상을 그 자리에서 만들고 즉시 연결하는 UX가 아직 구현되지 않았다.

### 2.6 검색이 관계를 반영하지 않는다

- `src/features/codex/ui/hooks/use-codex-filters.ts`
  - 검색 시 `searchCodexEntriesAction(...)`만 사용한다.
- `src/features/codex/actions.ts`
  - `semanticSearchCodexAction(...)`은 존재하지만 메인 검색 흐름에서 사실상 쓰이지 않는다.
- `src/features/codex/services/codex-search-service.ts`
  - `prepareTextChunkForEmbedding(...)`가 엔트리 본문/attributes/대사만 임베딩하고 링크 문맥은 전혀 포함하지 않는다.

즉, 관계를 만들었어도 검색 품질에 거의 반영되지 않는다.

### 2.7 카드/요약 UI가 아직 관계 기반으로 바뀌지 않았다

- `src/features/codex/ui/components/character-card.tsx`
  - `affiliation`을 `attrs.affiliation`에서 읽는다.
  - `skills`를 `attrs.traits`에서 읽는 버그성 코드가 있다.

카드가 관계 모델을 사용하지 않아 사용자가 관계를 열심히 입력해도 요약 UI에 반영되지 않는다.

---

## 3. 이번 리팩터링의 목표 상태

최종적으로 다음 상태를 만족해야 한다.

### 3.1 관계 저장 규칙

- 엔트리의 독립 속성은 `codex_entries.attributes`에 저장한다.
- 다른 엔트리와 연결되는 값은 `codex_entry_links`에 저장한다.
- 관계는 `preset_key + properties + episode range + description` 구조를 갖는다.
- 관계 라벨은 저장하지 않고, 프리셋 레지스트리에서 계산한다.

### 3.2 카테고리/관계 규칙

이번 단계에서는 유저 커스텀 카테고리와 유저 정의 관계 프리셋은 구현하지 않는다.

고정 카테고리만 지원한다.

- `character`
- `place`
- `item`
- `skill`
- `organization`
- `event`
- `faction`
- `race`
- `rule`
- `timeline`
- `quest`
- `title`

프리셋도 코드 상수/레지스트리로만 정의한다.

### 3.3 검색 규칙

- Postgres/Supabase가 원본 저장소다.
- 임베딩/벡터 검색은 보조 인덱스다.
- 검색은 "관계 문장"을 반영해야 한다.
- 1차에서는 엔트리 결과를 더 똑똑하게 반환하는 수준까지 구현한다.
- "관계 자체를 별도 hit type으로 반환하는 UI"는 follow-up으로 미뤄도 된다.

### 3.4 UX 규칙

- 엔트리 상세 페이지에서 관계 추가 시 대상 엔트리를 검색/선택할 수 있어야 한다.
- 원하는 대상이 없으면 같은 흐름 안에서 모달로 생성하고 바로 선택되어야 한다.
- 생성 후 현재 문맥을 잃지 않아야 한다.
- 들어오는 연결과 나가는 연결은 현재 엔트리 관점에서 자연스러운 라벨로 보이도록 해야 한다.

---

## 4. 이번 범위에서 하지 않을 것

이번 작업에서 의도적으로 제외한다.

- 그래프 페이지(조직도/관계도/React Flow 등) 실제 구현
- 유저 정의 카테고리
- 유저 정의 관계 프리셋
- 애매한 문자열 속성의 공격적인 자동 링크 변환
- 그래프 UI(관계 자체를 별도 hit type으로 반환하는 UI)까지의 확장

---

## 5. 설계 원칙

### 5.1 관계형 진실 + 임베딩 인덱스

- 관계의 진실은 `codex_entry_links`다.
- 임베딩은 검색 품질을 높이는 인덱스일 뿐이다.
- 링크 CRUD 이후 연관 엔트리의 임베딩을 갱신한다.

### 5.2 레거시 호환을 고려한 점진 전환

초기에는 점진 전환을 고려했지만, 이번 작업군에서는 레거시 호환을 유지하지 않는다.
따라서 `preset_key`를 필수로 만들고, `link_type`/`character_relations`는 제거한다.

### 5.3 관계성 있는 속성은 UI에서 제거하고 링크로 대체

아래 필드는 더 이상 일반 편집 필드로 노출하지 않는다.

- `character.affiliation`
- `character.skills`
- `skill.user`
- `organization.leader`
- `faction.leader`
- `title.holder`

이 값들은 관계 섹션에서만 다룬다.

### 5.4 속성 편집 UX는 유지하되 타입은 실제 UI와 맞춘다

현재 pill 입력을 사용하는 필드는 실제 스키마도 배열형으로 맞춘다. 적어도 현재 UI에서 반복적으로 쓰는 필드들은 저장 타입과 편집 타입이 일치해야 한다.

---

## 6. 권장 데이터 모델 변경안

## 6.1 `codex_entry_links` 확장

새 migration에서 아래 컬럼을 추가한다.

- `preset_key TEXT NOT NULL`
- `properties JSONB NOT NULL DEFAULT '{}'::jsonb`

선택 사항:

- `display_order INTEGER NULL`는 지금은 필요 없음
- `reverse_label TEXT NULL`는 저장하지 말고 프리셋에서 계산하는 것을 권장

### 권장 migration 예시 방향

```sql
ALTER TABLE public.codex_entry_links
  ADD COLUMN IF NOT EXISTS preset_key TEXT,
  ADD COLUMN IF NOT EXISTS properties JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.codex_entry_links
  ADD CONSTRAINT codex_entry_links_properties_is_object
  CHECK (jsonb_typeof(properties) = 'object');

CREATE INDEX IF NOT EXISTS idx_codex_entry_links_work_preset
  ON public.codex_entry_links(work_id, preset_key);
```

`preset_key`는 최종적으로 NOT NULL로 강화한다.

## 6.2 TypeScript 모델 변경

`src/core/types/codex.ts`에서 `CodexEntryLink`와 관련 record/input schema를 확장한다.

권장 shape:

```ts
export type RelationPresetKey =
  | "belongs_to"
  | "has_skill"
  | "participates_in"
  | "holds_title"
  | "obtained_at"
  | "related";

export interface CodexEntryLink {
  id: string;
  workId: string;
  fromEntryId: string;
  toEntryId: string;
  presetKey: RelationPresetKey;
  properties: Record<string, unknown>;
  description: string | null;
  startEpisode: number | null;
  endEpisode: number | null;
  source: EntryLinkSource;
  suggestionId: string | null;
  createdAt: string;
  updatedAt: string;
}
```

create/update input schema도 `presetKey`, `properties`를 받아야 한다.

### 중요한 호환 원칙

- 새 UI는 `presetKey`를 항상 보낸다.
- 서비스 레벨에서 `presetKey` 기준으로 카테고리 쌍 검증 + properties 검증을 수행한다.

## 6.3 프리셋 레지스트리 도입

새 파일을 만든다.

권장 파일:

- `src/features/codex/relations/relation-presets.ts`
- `src/features/codex/relations/relation-presenters.ts`
- `src/features/codex/relations/relation-validators.ts`

권장 타입:

```ts
interface RelationPropertyField {
  key: string;
  label: string;
  type: "text" | "select" | "number" | "boolean";
  required?: boolean;
  options?: readonly string[];
}

interface RelationPreset {
  key: RelationPresetKey;
  label: string;          // from -> to 관점 라벨
  reverseLabel: string;   // to -> from 관점 라벨
  fromCategories: CodexCategory[];
  toCategories: CodexCategory[];
  propertyFields: RelationPropertyField[];
}
```

### 1차 프리셋 권장안

| presetKey | fromCategories | toCategories | label | reverseLabel | properties |
|---|---|---|---|---|---|
| `belongs_to` | `character`, `faction` | `organization`, `faction` | 소속 | 구성원 | `role:text` |
| `has_skill` | `character` | `skill` | 보유 스킬 | 사용자 | `proficiency:select` |
| `participates_in` | `character`, `organization`, `faction` | `event` | 참여 | 참여자 | `role:text` |
| `holds_title` | `character`, `organization`, `faction` | `title` | 칭호 보유 | 보유자 | `status:text` 또는 비움 |
| `obtained_at` | `skill`, `item`, `quest`, `event` | `place` | 획득 위치 | 획득 대상 | `condition:text` |
| `related` | 전 카테고리 | 전 카테고리 | 관련 | 관련 | 없음 |

`has_skill.proficiency` 기본 옵션 예시:

- 입문
- 초급
- 중급
- 상급
- 극

프리셋은 처음부터 많게 잡지 말고, 실제 필요한 관계만 넣는다.

---

## 7. 엔트리 속성 정리 방안

### 7.1 독립 속성으로 남길 것

아래는 계속 `attributes`에 남긴다.

- `character.appearance`
- `character.age`
- `character.personality`
- `character.grade`
- `character.gradeHistory`
- `character.keyMoments`
- `traits` 계열
- 장소/아이템/이벤트/룰/퀘스트 등의 독립 서술 값

### 7.2 링크로 옮길 것

아래는 일반 속성 편집 UI에서 제거한다.

- `character.affiliation` -> `belongs_to`
- `character.skills` -> `has_skill`
- `skill.user` -> `has_skill`의 역방향 표현
- `organization.leader` -> `belongs_to` 또는 별도 `leads`를 추후 도입, 이번에는 `belongs_to.role = 수장/두목`으로 우선 수용 가능
- `faction.leader` -> 위와 동일
- `title.holder` -> `holds_title`

### 7.3 배열형으로 고쳐야 하는 필드

현재 UI와 맞추기 위해 최소한 아래는 배열형으로 맞춘다.

- `character.appearance: string[]`
- `character.personality: string[]`
- `traits: string[]`

주의: 모든 카테고리에서 `traits`가 UI에 존재하지만 스키마에서는 명시되지 않은 경우가 많다. `.passthrough()` 때문에 저장은 될 수 있어도 타입 일관성이 없다. 이번 리팩터링에서 적어도 편집 UI에 노출되는 배열 필드는 스키마에 명시해 두는 것이 좋다.

### 7.4 추천 작업 방식

가능하면 `CATEGORY_FIELDS`와 속성 스키마 정의의 드리프트를 줄인다.

최소 요구사항:

- 현재 UI에 노출되는 필드 중 타입이 충돌하는 것은 모두 수정
- 관계로 이동할 필드는 `CATEGORY_FIELDS`에서 제거

권장 추가 작업:

- 장기적으로는 필드 정의를 한 곳에서 선언하고 UI/검증이 공유하도록 정리

---

## 8. 구현 순서 (의존성 포함)

### 전체 순서 개요

1. 데이터 계약 고정
2. DB/타입 확장
3. 런타임에서 `character_relations` 제거
4. 프리셋 레지스트리/검증 추가
5. 링크 UI를 프리셋 기반으로 교체
6. quick create를 링크 폼에 연결
7. 관계 기반 검색 반영
8. 테스트/정리

아래 workstream으로 병렬화한다.

---

## 9. 병렬화 가능한 workstream

## Workstream A - DB/타입/프리셋 계약 고정

### 소유 파일

- `supabase/migrations/*`
- `src/core/types/codex.ts`
- `src/core/types/supabase.generated.ts`
- 신규 `src/features/codex/relations/*`

### 산출물

- `codex_entry_links` 확장 migration
- `CodexEntryLink` 타입 확장
- create/update input schema 확장
- 프리셋 레지스트리 및 검증 함수 초안

### 선행/후속 관계

- 선행: 없음
- 후속: Workstream B/C/D가 이 계약을 기준으로 구현 시작

### 주의

- `presetKey` / `properties` 필드 shape를 먼저 고정해야 한다.
- 다른 에이전트가 이 shape를 가정하고 구현할 수 있어야 한다.

## Workstream B - 런타임 통합 및 메인 페이지/카드 정리

### 소유 파일

- `app/(auth)/codex/[workId]/page.tsx`
- `src/features/codex/ui/components/codex-page-content.tsx`
- `src/features/codex/ui/components/character-card-grid.tsx`
- `src/features/codex/ui/components/character-card.tsx`
- `src/features/codex/ui/components/character-list-row.tsx` (있다면 같이 점검)
- `src/features/codex/ui/components/entry-sidebar.tsx`

### 산출물

- `CharacterRelation` 기반 런타임 제거
- 메인 페이지는 `initialEntryLinks`만 받음
- 카드/사이드바 요약이 링크 기반으로 동작
- `affiliation`/`skills` 요약이 attributes가 아니라 링크에서 계산됨

### 선행/후속 관계

- Workstream A의 타입 계약 고정 후 시작 가능
- Workstream C와 병렬 가능
- Workstream D와도 대부분 병렬 가능

### 주의

- `actions.ts`와 서비스 레벨까지 건드릴 필요는 없고, 우선 UI read path부터 정리 가능
- relation count는 반드시 `entryLinks` 기준으로 바꿀 것

## Workstream C - 링크 UI/Quick Create UX

### 소유 파일

- `src/features/codex/ui/components/entry-link-form.tsx`
- `src/features/codex/ui/components/entry-links-section.tsx`
- `src/features/codex/ui/components/quick-create-modal.tsx`
- `src/features/codex/ui/components/codex-entry-page-content.tsx`

### 산출물

- 프리셋 기반 링크 생성/편집 폼
- 동적 property 필드 렌더링
- 대상 엔트리 quick create 연결
- 생성 후 현재 페이지 유지 및 자동 선택
- 관계 라벨을 forward/reverse 기준으로 자연스럽게 표시

### 선행/후속 관계

- Workstream A 선행 필요
- Workstream B와 병렬 가능
- Workstream D와 병렬 가능

### 주의

- `QuickCreateModal`은 embedded 모드에서 `router.push`를 하지 않아야 한다.
- 폼에서 대상 엔트리 선택 후 프리셋 선택 가능하게 만들 것.

## Workstream D - 서비스/검색/임베딩

### 소유 파일

- `src/features/codex/services/codex-link-service.ts`
- `src/features/codex/actions.ts`
- `src/features/codex/services/codex-search-service.ts`
- `src/features/codex/ui/hooks/use-codex-filters.ts`
- 필요 시 `src/features/codex/data/codex-entry-links-repository.ts`
- 필요 시 `src/features/codex/data/codex-embeddings-repository.ts`

### 산출물

- 링크 생성/수정 시 프리셋/카테고리/프로퍼티 검증
- 링크 CRUD 후 양 endpoint 임베딩 갱신
- 임베딩 텍스트에 관계 문장 포함
- 메인 검색에서 semantic/hybrid action 사용

### 선행/후속 관계

- Workstream A 선행 필요
- Workstream B/C와 병렬 가능
- 최종 통합 시 action/service 충돌만 조정

### 주의

- `createEntryLinkAction` 입력 스키마가 바뀌면 `entry-link-form.tsx`와 같이 맞춰야 한다.
- 임베딩 갱신은 반드시 `fromEntryId`, `toEntryId` 둘 다 대상으로 한다.

## Workstream E - 테스트/QA/레거시 제거 점검

### 소유 파일

- `src/features/codex/actions.test.ts`
- `src/features/codex/services/codex-search-service.test.ts`
- `src/features/codex/services/codex-service.test.ts`
- `src/features/codex/ui/components/__tests__/*`
- `src/features/codex/ui/hooks/__tests__/use-codex-filters.dom.test.ts`

### 산출물

- 신규 계약 테스트
- 프리셋/검증 테스트
- relation-aware search 테스트
- quick create UX 테스트
- legacy read path 제거 검증

### 선행/후속 관계

- 각 workstream 산출물에 맞춰 병렬 작성 가능
- 최종 merge 직전 통합 회차 필요

---

## 10. 추천 서브에이전트 배치

### Subagent 1 - Schema/Contract Agent

담당:

- Workstream A 전담
- DB migration + TS types + preset registry 계약 고정

완료 기준:

- `CodexEntryLink`에 `presetKey`, `properties`가 들어가 있음
- create/update input schema가 확장됨
- 프리셋 레지스트리 파일이 존재함
- 다른 에이전트가 import 가능한 helper가 있음

### Subagent 2 - Read-path/UI Unification Agent

담당:

- Workstream B 전담
- `character_relations` read path 제거
- 카드/요약 UI를 링크 기반으로 수정

완료 기준:

- 메인 페이지가 더 이상 `initialRelations`를 받지 않음
- `CharacterRelation` 타입이 코덱스 메인 UI 경로에서 사라짐
- 카드에 표시되는 소속/관계 수가 링크 기준으로 동작

### Subagent 3 - Link UX Agent

담당:

- Workstream C 전담
- 프리셋 링크 폼 + quick create 연결

완료 기준:

- 링크 생성 폼에서 대상 선택 -> 프리셋 선택 -> property 입력 흐름이 동작
- 대상이 없으면 모달로 생성 후 자동 선택됨
- 현재 페이지 이동 없이 계속 작업 가능

### Subagent 4 - Search/Embedding Agent

담당:

- Workstream D 전담
- relation-aware embedding + semantic search 연결

완료 기준:

- 임베딩 텍스트에 관계 문장이 포함됨
- 링크 CRUD 후 양 endpoint 임베딩이 갱신됨
- 메인 검색이 `semanticSearchCodexAction`을 사용함

### Subagent 5 - Test/Integration Agent

담당:

- Workstream E 전담
- 테스트 보강 + merge 후 통합 점검

완료 기준:

- 새 프리셋 구조와 quick create 흐름을 커버하는 테스트가 있음
- legacy 경로가 사용되지 않는 것이 보장됨

---

## 11. 세부 작업 항목

## Phase 1 - DB/타입 확장

### 11.1 migration 추가

새 migration 파일을 추가한다.

작업:

- `codex_entry_links`에 `preset_key`, `properties` 추가
- `properties`가 object인지 check constraint 추가
- `preset_key` index 추가

검증:

- 기존 row가 migration 이후에도 읽혀야 한다.
- 기존 row는 `preset_key = null`, `properties = {}`로 동작 가능해야 한다.

### 11.2 generated types 갱신

작업:

- `src/core/types/supabase.generated.ts` 재생성

검증:

- `codex_entry_links` row 타입에 새 필드가 반영되어야 함

### 11.3 core 타입 확장

작업:

- `src/core/types/codex.ts`
  - `RelationPresetKey` 도입
  - `codexEntryLinkRecordSchema` 확장
  - `CodexEntryLink` 확장
  - `createEntryLinkInputSchema` 확장
  - `updateEntryLinkInputSchema` 확장

검증:

- `presetKey`와 `properties`가 없는 legacy input도 fallback 가능하게 둘지, 새 UI에서만 강제할지 정책을 확정할 것
- 권장: 서비스 레벨에서는 legacy fallback 허용, 새 UI는 presetKey 필수

### 11.4 프리셋 레지스트리 도입

작업:

- 신규 파일 생성
  - `relation-presets.ts`
  - `relation-validators.ts`
  - `relation-presenters.ts`
- helper 작성
  - `getRelationPreset(key)`
  - `getAllowedPresetsForEntryPair(fromCategory, toCategory)`
  - `validateRelationProperties(presetKey, properties)`
  - `getDisplayLabelForEntryPerspective(link, currentEntry, otherEntry)`

검증:

- 프리셋 없는 legacy link는 fallback label을 반환해야 함

---

## Phase 2 - Repository / Service / Action 계층 정리

### 12.1 `codex-entry-links-repository.ts` 확장

작업:

- create/update/select mapping에 `preset_key`, `properties` 반영
- update payload도 `presetKey`, `properties`를 지원하도록 수정

검증:

- create 후 다시 읽었을 때 값이 유지되어야 함

### 12.2 `codex-link-service.ts`에 검증 추가

작업:

- create 시
  - self-link 금지 유지
  - 두 엔트리 존재 확인 유지
  - `presetKey`가 있으면 카테고리 쌍 허용 여부 확인
  - `properties`가 preset schema를 만족하는지 확인
  - `linkType`은 preset label로 채우거나, legacy fallback으로만 사용
- update 시
  - `presetKey` 수정 정책 결정
    - 권장: update에서도 presetKey 변경 허용
  - `properties` 변경 시 다시 validate

검증:

- 예: `character -> skill`에서 `belongs_to`를 생성하려 하면 실패해야 함
- 예: `character -> skill`에서 `has_skill`은 성공해야 함
- 예: `has_skill`인데 `proficiency` 타입이 잘못되면 실패해야 함

### 12.3 link CRUD 후 임베딩 갱신

작업:

- `codex-link-service.ts`에 `embeddingsRepository`, `embeddingClient` optional dependency 추가
- `createEntryLinkForWorkForUser`, `updateEntryLinkForWorkForUser`, `deleteEntryLinkForWorkForUser`에서
  - `fromEntryId`
  - `toEntryId`
  두 엔트리에 대해 `triggerEmbeddingRefreshForEntryInBackground(...)` 호출

검증:

- 링크만 수정해도 검색 인덱스가 갱신되어야 함

### 12.4 action wiring 정리

작업:

- `src/features/codex/actions.ts`
  - link service context에 embedding deps 추가
  - 필요하면 link input schema와 action signature 갱신
- 기존 `characterRelation` action은 당장 삭제하지 않아도 되지만, 메인 UI 경로에서는 호출되지 않도록 만든다.

검증:

- `actions.ts`에서 새 link create/update/delete action이 프리셋 구조를 통과시킬 수 있어야 함

---

## Phase 3 - 메인 읽기 경로에서 `character_relations` 제거

### 13.1 코덱스 메인 페이지 수정

작업:

- `app/(auth)/codex/[workId]/page.tsx`
  - `listCharacterRelationsForWorkForUser(...)` 제거
  - `characterRelationsRepository` import 제거
  - `initialRelations` prop 제거
  - `initialEntryLinks`만 내려줌

검증:

- 페이지 로딩 시 관계 데이터는 오직 `entryLinks`만 존재해야 함

### 13.2 `codex-page-content.tsx` 수정

작업:

- `initialRelations`, `relations` state 제거
- `handleEntryCreated`, `handleEntryUpdated`에서 character relation refetch 제거
- `CharacterCardGrid`에 `entryLinks` 또는 character별 계산 가능한 데이터 전달
- `listCharacterRelationsAction` import 제거

검증:

- 파일 내에서 `CharacterRelation` 타입 사용이 사라져야 함

### 13.3 카드/리스트 요약 수정

작업:

- `character-card-grid.tsx`
  - `relations: CharacterRelation[]` prop 제거
  - 각 character와 연결된 link를 계산하도록 변경
- `character-card.tsx`
  - `relations` prop 제거 또는 `entryLinks` 기반 prop으로 변경
  - `affiliation`을 링크에서 추출
  - `relationCount`를 링크 수로 계산
  - 현재 `skills = attrs.traits` 버그 제거
- `character-list-row.tsx`, `entry-sidebar.tsx`도 동일 관점으로 점검

권장 helper:

- `getLinksForEntry(entryId, allLinks)`
- `getPrimaryMembershipSummary(entry, links, entryMap)`
- `getSkillSummaries(entry, links, entryMap)`

검증:

- `belongs_to` 링크를 추가하면 카드의 소속 요약이 바뀌어야 함
- 관계 수가 `entryLinks`를 기준으로 변해야 함

---

## Phase 4 - 속성 편집 UI 정리

### 14.1 `CATEGORY_FIELDS`에서 관계 필드 제거

작업:

- `src/features/codex/ui/codex-constants.ts`
  - `character.affiliation` 제거
  - `skill.user` 제거
  - `organization.leader` 제거
  - `faction.leader` 제거
  - `title.holder` 제거

검증:

- 엔트리 상세 페이지에서 위 필드가 일반 속성 카드로 더 이상 보이지 않아야 함

### 14.2 UI와 스키마 타입 맞추기

작업:

- `src/core/types/codex.ts`
  - pill 입력으로 쓰는 필드는 배열형으로 조정
  - 최소한 `appearance`, `personality`, `traits`는 UI와 맞춰 타입 정리

권장 예시:

```ts
appearance: z.array(z.string().trim().max(200)).optional()
personality: z.array(z.string().trim().max(200)).optional()
traits: z.array(z.string().trim().max(200)).optional()
```

검증:

- 상세 페이지에서 pill 입력 후 저장 시 validation error가 발생하지 않아야 함

### 14.3 기존 데이터 호환

원칙:

- 기존 string 값이 남아 있을 수 있으므로 read path에서 string -> array fallback을 잠시 허용해도 됨
- write path는 배열형으로 normalize

권장 helper:

- `normalizeStringOrStringArray(value): string[]`

---

## Phase 5 - 프리셋 기반 링크 UI 구현

### 15.1 `entry-link-form.tsx`를 프리셋 폼으로 교체

작업:

- 자유 텍스트 `linkType` 입력을 주 UX에서 제거
- 흐름을 다음 순서로 바꾼다.
  1. 대상 엔트리 선택/검색
  2. 현재 엔트리 카테고리 + 대상 카테고리 기준으로 허용 프리셋 노출
  3. 프리셋 선택
  4. 프리셋별 property 필드 렌더링
  5. 선택적으로 description/start/end 입력

필수 기능:

- target entry search result에 category 표시
- 선택된 target 기준으로 preset 목록 자동 축소
- preset property field 동적 렌더링

권장 UX:

- 허용 프리셋이 1개뿐이면 자동 선택
- 허용 프리셋이 없으면 submit 불가 + 안내 문구

### 15.2 Quick create 연결

작업:

- `QuickCreateModal`을 `EntryLinkForm` 안에서 실제로 사용
- `QuickCreateModal` props 확장
  - `redirectOnCreated?: boolean`
  - `initialCategory?: CodexCategory`
  - `allowedCategories?: CodexCategory[]`
- embedded 모드에서는 생성 성공 후 `router.push` 금지
- 생성된 엔트리를 `onCreated`로 돌려주고 즉시 `targetEntryId`로 선택

검증:

- 링크 폼에서 검색 결과가 없을 때 "새로 만들기"가 가능해야 함
- 새 엔트리 생성 후 현재 상세 페이지에 남아 있어야 함
- 생성된 엔트리가 자동 선택되어 바로 링크 생성 가능해야 함

### 15.3 `entry-links-section.tsx` 표시 방식 개선

작업:

- 현재의 단순 `link.linkType` 출력 대신 preset presenter 사용
- 현재 엔트리 기준 forward/reverse label 적용
- property chip 표시
  - 예: `소속 • 두목`
  - 예: `보유 스킬 • 숙련도 상`
- incoming/outgoing 구분은 유지 가능하나, 라벨은 반드시 자연어 기준으로 보이게 할 것

검증:

- 같은 링크가 양쪽 엔트리에서 서로 다른 적절한 라벨로 보이는지 확인

### 15.4 `codex-entry-page-content.tsx` 연동

작업:

- `EntryLinksSection`이 새 form contract를 쓰도록 연결
- save/toast/error 처리 점검
- 관계성 필드가 일반 attribute 섹션에서 제거된 뒤에도 필요한 정보가 relation section에서 충분히 보이게 정리

---

## Phase 6 - 검색/임베딩을 관계 반영형으로 전환

### 16.1 관계 문장 생성기 추가

작업:

- `src/features/codex/services/codex-search-service.ts` 또는 신규 helper 파일에 관계 문장 생성 로직 추가

권장 함수:

```ts
buildRelationSentencesForEntry(
  entry: CodexEntry,
  links: CodexEntryLink[],
  entryMap: Map<string, CodexEntry>
): string[]
```

예시 출력:

- `홍길동은 활빈당의 두목이다.`
- `홍길동은 비월참을 숙련도 상으로 사용한다.`
- `비월참은 흑룡 던전에서 습득할 수 있다.`
- `홍길동은 공작 칭호를 보유한다.`

### 16.2 `prepareTextChunkForEmbedding(...)` 확장

현재 함수는 엔트리만 받는다. 아래 중 하나를 택한다.

#### 권장안 A

- `prepareTextChunkForEmbedding(entry, relationLines?)` 형태로 확장
- relation lines를 뒤에 append

#### 대안 B

- 신규 함수 `prepareEntryDocumentForEmbedding(...)`를 만들고 기존 함수는 내부에서만 사용

권장:

- 기존 테스트 영향이 적은 방식으로 A 또는 B 선택
- 문장 길이 제한 로직(`MAX_TEXT_CHUNK_CHARACTERS`)은 유지

### 16.3 embedding refresh 시 relation context를 함께 로드

작업:

- 엔트리 임베딩 생성 시 `listForEntry(...)`로 링크를 불러오고
- 관련 엔트리 이름을 알기 위해 상대 엔트리 snapshot을 읽어 relation sentences 생성

주의:

- N+1이 생길 수 있으므로 우선 correctness를 맞추고, 이후 최적화한다.
- 1차에서는 엔트리 1개 refresh에서 추가 조회가 조금 늘어나는 것은 감수 가능

### 16.4 메인 검색 훅 교체

작업:

- `src/features/codex/ui/hooks/use-codex-filters.ts`
  - `searchCodexEntriesAction(...)` 대신 `semanticSearchCodexAction(...)` 사용
  - `statusFilter` 전달 유지
  - 필요하면 `worldFilter/category`도 전달
  - 실패 시 keyword search fallback을 둘지 결정

권장:

- semantic search 실패 시만 기존 `searchCodexEntriesAction`으로 fallback

검증:

- `활빈당` 검색 시 `홍길동`이 relation context 때문에 결과에 잡혀야 함
- `홍길동` 검색 시 관련 엔트리 본문도 더 잘 노출되어야 함

### 16.5 follow-up 후보

이번 범위 밖이어도 문서에 남겨둘 것:

- 검색 결과를 `entry hit`와 `relation hit`로 분리해 보여주기
- relation snippet/highlight UI

---

## Phase 7 - 레거시 정리

### 17.1 런타임에서 `character_relations` 사용 제거 확인

작업:

- 메인 코덱스 UI 경로에서 `character_relations` repository/action/service 호출이 남아 있는지 grep 확인
- 남아 있다면 제거

완료 기준:

- 코덱스 메인 페이지, 상세 페이지, 카드, 검색, 링크 편집 흐름에서 `CharacterRelation` 타입을 사용하지 않는다.

### 17.2 legacy action 처리 전략

선택지:

#### 안전한 전략 (권장)

- 기존 `characterRelation` actions/repository는 남겨두되 deprecated 주석 처리
- UI에서 전혀 호출하지 않게 함
- 다음 PR에서 drop table/migrate cleanup 진행

#### 공격적 전략

- 이번 작업에서 관련 액션/레포 삭제
- 단, 테스트/호환 영향이 크면 비추천

권장:

- 이번 작업은 "사용 중지"까지만
- 실제 삭제는 follow-up PR

---

## 12. 테스트 계획

## 18.1 타입/검증 테스트

추가 또는 수정 대상:

- `src/core/types/codex.test.ts`

반드시 커버할 것:

- `CodexEntryLink` record parsing with `preset_key`, `properties`
- `createEntryLinkInputSchema` validation
- self-link 금지
- episode range 검증
- properties object validation

## 18.2 서비스 테스트

추가 또는 수정 대상:

- `src/features/codex/actions.test.ts`
- 신규 `codex-link-service.test.ts`를 만들어도 좋음

반드시 커버할 것:

- 허용되지 않은 category pair 차단
- 허용된 pair 생성 성공
- preset property validation
- link CRUD 후 embedding refresh trigger 호출

## 18.3 검색 서비스 테스트

수정 대상:

- `src/features/codex/services/codex-search-service.test.ts`

반드시 커버할 것:

- relation lines가 text chunk에 포함되는지
- max chunk length를 넘지 않는지
- relation label/preset별 문장 생성이 의도대로 되는지

## 18.4 UI 컴포넌트 테스트

수정 대상:

- `src/features/codex/ui/components/__tests__/codex-entry-page-content.test.tsx`
- `src/features/codex/ui/components/__tests__/codex-page-content.test.tsx`
- `src/features/codex/ui/components/__tests__/character-card.test.tsx`
- 필요 시 신규 `entry-link-form.test.tsx`, `entry-links-section.test.tsx`, `quick-create-modal.test.tsx`

반드시 커버할 것:

- 관계 필드가 attribute 섹션에서 사라졌는지
- 링크 폼에서 preset 선택 시 property input이 나타나는지
- quick create 후 현재 문맥 유지되는지
- 카드의 affiliation/skills/관계 수가 links 기준인지

## 18.5 Hook 테스트

수정 대상:

- `src/features/codex/ui/hooks/__tests__/use-codex-filters.dom.test.ts`

반드시 커버할 것:

- 검색 시 `semanticSearchCodexAction`이 호출되는지
- debounce/response race handling 유지되는지
- fallback search 전략이 있다면 그 분기도 테스트할 것

---

## 13. 수동 QA 시나리오

아래는 실제 브라우저에서 반드시 확인할 것.

### 시나리오 A - character -> organization 소속 연결

1. 홍길동 엔트리 열기
2. 연결 추가
3. 대상 `활빈당` 선택
4. 프리셋 `소속` 선택
5. `role = 두목` 입력
6. 저장
7. 홍길동 페이지에서 `활빈당 - 소속 - 두목`처럼 보이는지 확인
8. 활빈당 페이지에서 같은 링크가 `홍길동 - 구성원 - 두목`처럼 보이는지 확인
9. 카드 요약에서 홍길동 소속이 반영되는지 확인

### 시나리오 B - character -> skill 보유 스킬 연결

1. 홍길동 페이지에서 연결 추가
2. 대상 `비월참`이 없으면 quick create 모달로 생성
3. 생성 후 현재 페이지를 벗어나지 않는지 확인
4. 자동 선택된 `비월참`에 `보유 스킬`, `숙련도 상` 연결 생성
5. 카드 또는 요약 섹션에 스킬 정보가 반영되는지 확인

### 시나리오 C - skill -> place 획득 위치

1. 비월참 페이지에서 연결 추가
2. 대상 `흑룡 던전` 선택
3. `획득 위치` 프리셋 연결
4. 검색에서 `흑룡 던전` 또는 `비월참` 질의 시 relation context가 반영되는지 확인

### 시나리오 D - title -> holder 역방향 표현

1. `공작` 칭호 페이지 생성/열기
2. 홍길동에게 `칭호 보유` 링크 연결
3. 홍길동 페이지와 공작 페이지 양쪽에서 라벨이 자연스럽게 보이는지 확인

---

## 14. PR 분리 권장안

큰 작업이므로 한 PR에 몰지 말고 아래 순서로 나누는 것이 좋다.

### PR 1 - Data contract

포함:

- migration
- generated types
- core types
- preset registry
- repository mapping

완료 기준:

- 빌드가 깨지지 않음
- 아직 UI는 legacy여도 괜찮음

### PR 2 - Runtime unify

포함:

- main page / page content / card stack에서 `character_relations` 제거
- link 기반 relation count/summary 반영
- relational attributes 제거 시작

완료 기준:

- 메인 UI가 더 이상 `CharacterRelation`에 의존하지 않음

### PR 3 - Preset link UX

포함:

- entry link form 리뉴얼
- quick create 연결
- entry links section 표시 개선

완료 기준:

- 엔트리 상세 페이지에서 관계 추가 UX가 원하는 흐름으로 동작

### PR 4 - Search/embedding

포함:

- relation-aware embedding
- link CRUD after refresh
- semantic search hook 연결

완료 기준:

- 관계가 검색 품질에 반영됨

### PR 5 - Cleanup/test hardening

포함:

- 테스트 보강
- deprecated 정리
- follow-up TODO 정리

---

## 15. merge 순서 및 충돌 주의 파일

충돌 가능성이 높은 파일:

- `src/features/codex/actions.ts`
- `src/core/types/codex.ts`
- `src/features/codex/services/codex-link-service.ts`
- `src/features/codex/ui/components/codex-entry-page-content.tsx`

권장 merge 순서:

1. Subagent 1의 contract commit 먼저 merge
2. Subagent 2/3/4 병렬 구현
3. Subagent 5가 테스트/통합 branch에서 재정리

---

## 16. 정의된 완료 기준 (Definition of Done)

아래를 모두 만족해야 완료로 본다.

### 필수

- [ ] 코덱스 메인 페이지와 상세 페이지가 `character_relations`를 사용하지 않는다.
- [ ] `codex_entry_links`가 `preset_key`, `properties`를 가진다.
- [ ] `entry-link-form`이 자유 텍스트 중심이 아니라 프리셋 중심으로 동작한다.
- [ ] 링크 생성 중 대상 엔트리를 quick create로 만들고 바로 연결할 수 있다.
- [ ] 관계성 있는 필드가 일반 attribute 편집 영역에서 제거된다.
- [ ] 카드/요약 UI가 링크를 기준으로 소속/관계 수/스킬 요약을 계산한다.
- [ ] 관계 문장이 임베딩에 반영된다.
- [ ] 링크 CRUD 후 관련 엔트리 임베딩이 갱신된다.
- [ ] 메인 검색이 semantic/hybrid search를 사용한다.

### 권장

- [ ] legacy link도 fallback label로 무리 없이 표시된다.
- [ ] string/array 혼재된 기존 데이터도 read path에서 어느 정도 호환된다.
- [ ] 테스트가 새 계약을 충분히 커버한다.

---

## 17. follow-up backlog (이번 범위 밖이지만 남겨둘 것)

- `character_relations` 테이블 drop migration
- 관계 hit를 별도 타입으로 보여주는 고급 검색 UI
- 그래프/조직도 페이지
- 유저 커스텀 프리셋
- 유저 커스텀 카테고리
- 관계 생성 시 대량 exact-match migration helper
- 프리셋 관리용 admin UI

---

## 18. 가장 먼저 시작할 작업 체크리스트

에이전트가 착수할 때 바로 따라가면 되는 초기 순서다.

1. `codex_entry_links` 확장 migration 작성
2. `src/core/types/codex.ts`에 `presetKey`, `properties`, `RelationPresetKey` 추가
3. 프리셋 레지스트리 파일 생성
4. `codex-entry-links-repository.ts` mapping 수정
5. `app/(auth)/codex/[workId]/page.tsx`에서 `character_relations` read 제거
6. `codex-page-content.tsx`에서 `initialRelations` 제거
7. `character-card.tsx`를 링크 기반 요약으로 수정
8. `entry-link-form.tsx`를 프리셋 폼으로 교체
9. `quick-create-modal.tsx` embedded 모드 추가
10. `codex-search-service.ts`에 relation sentence 생성 추가
11. `use-codex-filters.ts`를 semantic search로 교체
12. 테스트 보강
