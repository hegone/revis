# REV-38 코덱스 카드 UI + 등록/수정 모달 + 검색 (Frontend)

**Status:** Draft
**Author:** Agent
**Created:** 2026-03-01
**Last Updated:** 2026-03-01
**Linear:** REV-38
**Parent:** REV-5
**Assigned Agent:** Claude Code
**Depends on:** REV-40 (코덱스 CRUD Server Actions 완료 후 진행)
**Related Spec:** `docs/DESIGN.md`, `docs/ARCHITECTURE.md`
**Design Reference:** `docs/design/revis-codex.jsx` (UI 프로토타입 — 전체 참조)

## Goal

코덱스(설정 DB) 전용 페이지의 **전체 프론트엔드 UI**를 구현한다.

- 카테고리별 코덱스 카드 UI (캐릭터, 장소, 아이템, 스킬, 조직 등)
- 캐릭터 카드: 이름, 외모, 성격, 말투, 등급, 등장 회차, 관계
- 설정 등록/수정 모달 (2단계: 카테고리 선택 → 카테고리별 폼)
- 검색바 + 카테고리 필터 + 상태 필터 + 정렬
- 설정 상세 패널 (슬라이드인)
- 설정 변경 이력 뷰
- 삭제 확인 모달 (결과물 영향 표시)

## Context

- `docs/design/revis-codex.jsx`에 전체 UI 프로토타입이 존재. 인라인 스타일 → **Tailwind CSS + 디자인 토큰**으로 변환 필요.
- REV-40에서 코덱스 CRUD Server Actions가 구현됨 (types, data, services, actions).
- 기존 UI 패턴: `features/works/ui/components/` (works-page-content, create-work-modal 등) 참조.
- 디자인 토큰: `app/globals.css`의 CSS custom properties (`--ink`, `--coral`, `--bg` 등) 사용.
- 코어 UI: `core/ui/` (Button, Modal, Badge, ChipGroup, EmptyState, Toast) 재사용.
- Route: `app/(auth)/works/[workId]/codex/` 하위.

## Non-Goals

- 벡터/시맨틱 검색 UI — REV-41 + 별도 연동 이슈
- 에디터 사이드바 연동 — REV-39
- AI 설정 추출/제안 UI (codex_suggestions) — 별도 이슈
- AI 변경 감지 피드 (revis-codex.jsx의 "AI 감지 변경사항" 섹션) — AI 파이프라인 이슈와 함께 구현
- 내보내기(Export) 기능 — Phase 2

## Approach

- **레이어링:** UI 컴포넌트는 Server Actions만 호출 (data/services 직접 import 금지)
- **Page = Server Component:** `app/(auth)/works/[workId]/codex/page.tsx`에서 초기 데이터 fetch → Client Component로 전달
- **디자인 구현:** 프로토타입의 레이아웃/구조/상호작용을 충실히 반영하되, 인라인 스타일 → Tailwind CSS + 디자인 토큰(`var(--*)`) 변환
- **기존 패턴 준수:** works 페이지 구현 패턴(works-page-content, create-work-modal 등) 참조
- **컴포넌트 분할:** 파일 ≤ 1,200줄, 함수 ≤ 100줄 제한 준수. 큰 컴포넌트는 역할별 분리

## Design Reference Summary (from `revis-codex.jsx`)

프로토타입의 주요 UI 구성:

### 헤더
- "Revis · {작품명} · {회차수}" 브랜딩
- 검색바 (⌘K 단축키)
- 회차 범위 필터 (from–to)
- 상태 필터 (전체/확정/초안)
- 내보내기/새 설정 버튼

### AI 변경사항 섹션 (Phase 2 — 이 이슈 범위 밖)
- 에피소드별 그룹핑, 확인/기각 액션

### 인물 섹션
- 카드 그리드 (주인공 카드는 넓게, 2컬럼 span)
- 각 카드: 이름, 등급(A/B/C/S 등), 역할, 외모, 스킬, 등장범위, 말투 샘플
- 주인공 카드: 관계 목록 + 최근 변경사항 포함
- 회차 범위 활성 시: 범위 내 변경사항 하이라이트
- 초안(draft) 카드: 점선 테두리 + 경고 배지

### 세계관 섹션
- 리스트 뷰 (카테고리 아이콘 + 이름 + 등급 + 설명 + 등장정보)
- 카테고리 필터 탭 (전체, 장소, 아이템, 스킬, 조직)
- 정렬 옵션 (언급순, 최근변경순, 등장순, 이름순)
- AI 변경 감지 인디케이터

### 상세 패널 (슬라이드인, 우측)
- **캐릭터:** 말투, 스킬, 외모, 성격, 등급 변천, 주요 장면 타임라인, 관계, 등장 범위
- **세계관:** 카테고리 아이콘, 등급, 설명, 변경 이력

### 등록 모달 (2단계)
- Step 0: 카테고리 선택 그리드 (5개 카테고리, 아이콘+설명)
- Step 1: 카테고리별 필드 폼 (이름 필수, 나머지 optional)

### 삭제 확인 모달
- 결과물 표시: 변경 이력 N건, 모순 기록 N건, 임베딩/인덱스

## Steps

### 1. [ ] 라우트 + 페이지 스캐폴드

- **Affected files:**
  - Create: `app/(auth)/works/[workId]/codex/page.tsx`
  - Create: `app/(auth)/works/[workId]/codex/loading.tsx`
- **Scope:**
  - `page.tsx`: Server Component
    - `params`에서 `workId` 추출 (Next.js 16 async params)
    - `requireAuth()` 인증 확인
    - Server Action으로 초기 데이터 fetch: codex entries, character relations, work info
    - `<CodexPageContent>` Client Component에 데이터 전달
  - `loading.tsx`: Skeleton UI (카드 그리드 + 리스트 placeholder)
- **Acceptance:**
  - `/works/[workId]/codex` 라우트 접근 가능
  - 인증 미달 시 리다이렉트
  - 스켈레톤 로딩 표시

### 2. [ ] 코어 공유 컴포넌트 (codex feature 내)

- **Affected files:**
  - Create: `src/features/codex/ui/components/grade-badge.tsx`
  - Create: `src/features/codex/ui/components/category-icon.tsx`
  - Create: `src/features/codex/ui/components/codex-status-badge.tsx`
- **Scope:**
  - **GradeBadge:** 등급(F/E/D/C/B/A/S/SS/SSS/?) 표시. 등급별 색상 매핑 (프로토타입 `GRADE_STYLE` 참조). `mono` 폰트.
  - **CategoryIcon:** 카테고리별 아이콘 (lucide-react 사용). character→User, place→Map, item→Sword, skill→Zap, organization→Building.
  - **CodexStatusBadge:** confirmed/draft 상태 표시. draft = 노란 점선 스타일.
- **Acceptance:**
  - 모든 등급/카테고리/상태에 대해 올바른 스타일 렌더링
  - Tailwind + 디자인 토큰 사용 (인라인 스타일 / 하드코딩 hex 금지)

### 3. [ ] 코덱스 헤더 (검색 + 필터 + 액션)

- **Affected files:**
  - Create: `src/features/codex/ui/components/codex-header.tsx`
- **Scope:**
  - 검색바 (⌘K 단축키, 실시간 필터링)
  - 회차 범위 필터 (from/to 숫자 입력)
  - 상태 필터 세그먼트 버튼 (전체/확정/초안)
  - "새 설정" 버튼 (create modal 트리거)
  - 내보내기 버튼 — placeholder (비활성 / "준비 중" 드롭다운)
- **Acceptance:**
  - 검색어 입력 시 카드/리스트 실시간 필터링
  - 회차 범위 활성 시 시각적 표시 (코랄 테두리)
  - 상태 필터 토글 동작

### 4. [ ] 캐릭터 카드 그리드

- **Affected files:**
  - Create: `src/features/codex/ui/components/character-card-grid.tsx`
  - Create: `src/features/codex/ui/components/character-card.tsx`
- **Scope:**
  - **CharacterCardGrid:**
    - 2컬럼 그리드 (캐릭터 3명 이상일 때)
    - 주인공 카드: `gridColumn: 1 / -1` (전체 너비)
    - 주인공 판별: 언급 횟수 최다 캐릭터 (프로토타입 `protagonistId` 로직)
    - 회차 범위 활성 시 범위 밖 캐릭터 dimmed 처리
  - **CharacterCard:**
    - 상단 컬러 바 (등급 색상)
    - 이름 + 등급 배지 + 역할 + 초안 마크
    - 외모 설명 (한 줄)
    - 스킬 (· 구분) + 등장 범위 + 언급 횟수
    - 말투 샘플 (일반: 1줄 인용, 주인공: 2줄 speech bubble)
    - 주인공 전용 우측 컬럼: 관계 목록 + 최근 변경사항
    - 회차 범위 내 변경사항 하이라이트 박스
    - 클릭 → 상세 패널 열기
    - 호버: 살짝 올라가는 애니메이션 + 이름 코랄 색상
- **Acceptance:**
  - 주인공이 자동으로 가장 넓은 카드로 표시
  - 초안 캐릭터가 점선 테두리로 구분
  - 카드 클릭으로 상세 패널 열림

### 5. [ ] 세계관 엔트리 리스트

- **Affected files:**
  - Create: `src/features/codex/ui/components/world-entry-list.tsx`
  - Create: `src/features/codex/ui/components/world-entry-row.tsx`
- **Scope:**
  - **WorldEntryList:**
    - 카테고리 필터 탭 (전체, 장소, 아이템, 스킬, 조직 + 이벤트, 커스텀)
    - 정렬 드롭다운 (언급순, 최근변경순, 등장순, 이름순)
    - 빈 상태 처리 (검색 결과 없음 vs 설정 없음)
  - **WorldEntryRow:**
    - 카테고리 아이콘 (색상 배경)
    - 이름 + 등급 배지 + 초안 마크 + AI 변경 감지 인디케이터
    - 설명 (2줄 ellipsis)
    - 등장 회차 + 언급 횟수
    - 회차 범위 내 변경사항 인라인 표시
    - 클릭 → 상세 패널 열기
    - 호버: 배경색 변경 + 라운드 처리
- **Acceptance:**
  - 카테고리 필터 + 정렬이 동작
  - 검색 + 상태 필터와 조합 동작
  - 빈 상태 적절히 표시

### 6. [ ] 상세 패널 (캐릭터 + 세계관)

- **Affected files:**
  - Create: `src/features/codex/ui/components/codex-detail-panel.tsx`
  - Create: `src/features/codex/ui/components/character-detail-view.tsx`
  - Create: `src/features/codex/ui/components/world-detail-view.tsx`
- **Scope:**
  - **CodexDetailPanel:** (공통 래퍼)
    - 오버레이 (blur backdrop) + 우측 슬라이드인 패널 (max 560px)
    - 상단 바: 뒤로가기, 편집 버튼, 삭제 버튼
    - ESC 키로 닫기
    - 애니메이션: slideIn (우측에서)
  - **CharacterDetailView:**
    - 이름 + 등급 + 초안 상태
    - 역할 · 소속 · 나이
    - 말투 샘플 (speech bubbles)
    - 스킬 칩 목록
    - 외모 텍스트
    - 성격 텍스트
    - 등급 변천 타임라인 (에피소드 → 등급 → 메모, 세로 라인 연결)
    - 주요 장면 타임라인 (에피소드 → 라벨, 에디터 링크 아이콘)
    - 관계 목록 (클릭 → 해당 캐릭터 상세로 전환)
    - 등장 범위 + 언급 횟수 footer
  - **WorldDetailView:**
    - 카테고리 아이콘 + 이름 + 등급 + 초안 상태
    - 카테고리 · 등장회차 · 언급횟수
    - 설명 텍스트
    - 변경 이력 (AI 자동 배지, 에피소드별)
- **Acceptance:**
  - 패널 오버레이 클릭으로 닫힘
  - 캐릭터 관계 클릭 시 해당 캐릭터로 패널 전환
  - 모든 데이터 필드가 프로토타입과 동일하게 표시

### 7. [ ] 등록 모달 (2단계)

- **Affected files:**
  - Create: `src/features/codex/ui/components/codex-create-modal.tsx`
- **Scope:**
  - **Step 0 — 카테고리 선택:**
    - 2×3 그리드 (character, place, item, skill, organization + event/custom)
    - 각 카드: 아이콘 + 라벨 + 설명
    - 호버: 카테고리 색상 테두리 + 그림자
  - **Step 1 — 카테고리별 폼:**
    - 카테고리별 필드 동적 렌더링 (CAT_DEF.fields 참조)
    - 이름 필드: 필수 (`*` 표시)
    - 등급 선택: 버튼 그룹 (F~SSS + ?, mono 폰트, 등급 색상)
    - 말투/스킬: textarea (줄바꿈/쉼표 구분 안내)
    - 일반 필드: text input
    - 뒤로가기 → Step 0
    - 등록 버튼: 코랄 색상, Server Action 호출
    - 에러 처리: 이름 비어있으면 토스트, 플랜 한도 초과 시 업그레이드 유도
  - Modal wrapper: `core/ui/modal.tsx` 사용 또는 자체 modal (프로토타입 스타일 참조)
- **Acceptance:**
  - 2단계 흐름이 자연스럽게 동작
  - 카테고리별 올바른 필드 렌더링
  - 등록 성공 시 목록에 반영 + 토스트
  - 플랜 한도 초과 시 업그레이드 메시지

### 8. [ ] 삭제 확인 모달

- **Affected files:**
  - Create: `src/features/codex/ui/components/codex-delete-modal.tsx`
- **Scope:**
  - 삭제 대상: 이름 + 카테고리
  - 결과물 표시 (빨간 배경 박스):
    - 변경 이력 N건
    - 관련 모순 기록 N건
    - 임베딩 및 검색 인덱스
    - "이 작업은 되돌릴 수 없습니다" 경고
  - 취소/삭제 버튼
  - 삭제 성공 시 목록 갱신 + 토스트
- **Acceptance:**
  - 결과물 수치가 올바르게 표시
  - 삭제 후 목록 + 상세 패널이 정리됨

### 9. [ ] 메인 페이지 오케스트레이터 + 상태 관리

- **Affected files:**
  - Create: `src/features/codex/ui/components/codex-page-content.tsx`
  - Create: `src/features/codex/ui/hooks/use-codex-filters.ts`
- **Scope:**
  - **CodexPageContent (Client Component):**
    - 전체 상태 관리: search, selectedChar, selectedEntry, worldFilter, statusFilter, worldSort, epRange, createModal, deleteModal
    - 하위 컴포넌트 조합: Header + Characters + World + DetailPanel + CreateModal + DeleteModal + Toast
    - 키보드 단축키: ⌘K (검색 포커스), ESC (모달/패널 닫기)
  - **useCodexFilters hook:**
    - search, category filter, status filter, sort, episode range 상태 + 파생 값
    - 필터 적용된 캐릭터/세계관 목록 계산 (useMemo)
    - 회차 범위 필터 유틸 (inRange, hasChangeInRange)
  - Server Actions 호출: create, update, delete → 낙관적 업데이트 또는 refetch
- **Acceptance:**
  - 모든 필터 조합이 올바르게 동작
  - 모달/패널 간 상태 전환이 자연스러움
  - 키보드 단축키 동작

### 10. [ ] 수정 모드 (인라인 또는 모달)

- **Affected files:**
  - Create: `src/features/codex/ui/components/codex-edit-modal.tsx` (또는 detail panel 내 인라인 편집)
- **Scope:**
  - 상세 패널에서 "편집" 버튼 클릭 시:
    - Option A: 편집 모달 (등록 모달과 유사한 폼, 기존 값 프리필)
    - Option B: 상세 패널 내 인라인 편집 (필드 클릭 → 입력 모드)
  - MVP에서는 **Option A (편집 모달)** 추천 — 구현 복잡도 낮음
  - 수정 시 `updateCodexEntryAction` 호출
  - 수정 성공 시 목록 + 상세 패널 갱신 + 토스트
- **Acceptance:**
  - 기존 값이 폼에 프리필됨
  - 수정 후 changelog에 자동 기록됨 (BE에서 처리)
  - 목록 + 상세 패널에 변경 반영

### 11. [ ] 테스트 추가

- **Affected files:**
  - Create: `src/features/codex/ui/components/__tests__/` (컴포넌트별)
  - Create: `src/features/codex/ui/hooks/__tests__/use-codex-filters.dom.test.ts`
- **Scope:**
  - **컴포넌트 테스트 (React Testing Library):**
    - GradeBadge: 등급별 올바른 색상/텍스트 렌더링
    - CharacterCard: 데이터 표시 + 클릭 이벤트
    - WorldEntryRow: 카테고리 아이콘 + 데이터 표시
    - CodexCreateModal: 2단계 흐름, 카테고리 선택 → 폼 렌더링
    - CodexDeleteModal: 결과물 표시 + 삭제/취소 동작
    - CodexPageContent: 검색 필터링 동작
  - **Hooks 테스트:**
    - useCodexFilters: 필터 조합 검증, 회차 범위 필터 로직
  - **에러 경로:**
    - 빈 데이터 렌더링
    - 플랜 한도 초과 에러 처리
    - 삭제 실패 에러 처리
- **Acceptance:**
  - happy-path + 에러 경로 모두 포함
  - `pnpm test` 통과

### 12. [ ] 검증 및 Linear 업데이트

- **Scope:**
  - `pnpm typecheck && pnpm lint && pnpm test` 통과 확인
  - 브라우저에서 전체 흐름 수동 테스트:
    1. 코덱스 페이지 진입
    2. 검색 + 필터 동작
    3. 캐릭터/세계관 카드 클릭 → 상세 패널
    4. 새 설정 등록 → 목록 반영
    5. 설정 수정 → changelog 확인
    6. 설정 삭제 → 확인 모달 → 목록 정리
  - Linear REV-38에 Verification 코멘트 기록
- **Acceptance:**
  - CI 게이트 통과
  - 프로토타입과 동일한 UX 흐름

## Acceptance Criteria (Overall)

- [ ] 코덱스 전용 페이지(`/works/[workId]/codex`)가 동작한다.
- [ ] 캐릭터 카드 그리드가 프로토타입과 동일한 레이아웃으로 표시된다.
- [ ] 세계관 리스트가 카테고리별 필터 + 정렬과 함께 표시된다.
- [ ] 검색바 + 상태 필터 + 회차 범위 필터가 조합 동작한다.
- [ ] 등록 모달에서 카테고리 선택 → 카테고리별 폼 → 등록 흐름이 완성된다.
- [ ] 상세 패널에서 캐릭터/세계관 정보가 프로토타입과 동일하게 표시된다.
- [ ] 삭제 확인 모달에서 결과물 영향이 표시되고, 삭제가 동작한다.
- [ ] Free 플랜 50개 초과 시 업그레이드 유도 메시지가 표시된다.
- [ ] Tailwind CSS + 디자인 토큰 사용 (하드코딩 hex/px 없음).
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` 모두 통과한다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-01 | 수정은 모달 방식 (Option A) | 인라인 편집은 복잡도가 높고, MVP에서는 모달이 충분. Phase 2에서 인라인 전환 가능 |
| 2026-03-01 | AI 변경 감지 피드는 이 이슈 범위 밖 | AI 파이프라인(codex_suggestions)이 아직 없으므로, 해당 UI는 AI 이슈에서 구현 |
| 2026-03-01 | 내보내기(Export)는 placeholder | 기능 미구현 상태에서 "준비 중" 표시만 |
| 2026-03-01 | 주인공 판별: 언급 횟수 최다 캐릭터 | 프로토타입 로직 준수. 사용자 지정 주인공 설정은 Phase 2 |
| 2026-03-01 | 회차 범위 필터: 프로토타입의 Option C (헤더 통합) | 별도 UI 없이 헤더에서 바로 범위 입력. 간결하고 접근성 좋음 |

## Risks & Open Questions

- [ ] `codex_entries.attributes` JSONB 구조가 카테고리마다 다름 — 프론트에서 안전하게 파싱/표시하는 패턴 필요 (Zod parse 또는 optional chaining)
- [ ] 프로토타입에서 `gradeHistory`, `keyMoments`, `relations` 등은 DB 스키마에 직접 대응하는 컬럼 없음 — `attributes` JSONB에 포함하거나 별도 조회 로직 필요
- [ ] 큰 codex 데이터셋(Master 플랜, 수백 개)에서의 렌더링 성능 — 가상화(virtualization) 필요 여부는 Phase 2에서 판단
- [ ] 캐릭터 관계 UI: 프로토타입에서는 읽기만 표시 — 관계 등록/수정 UI를 이 이슈에 포함할지 별도로 뺄지

## Rollback Plan

- 코드 revert로 즉시 복구
- 라우트만 제거하면 기존 기능 영향 없음
- DB 변경 없음 (프론트엔드 전용)
