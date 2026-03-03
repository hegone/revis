# REV-39 에디터 사이드바 설정 빠른 검색 (Frontend)

**Status:** Phase A Complete (Steps 1-3, 7 done — search + panel + editor integration + tests)
**Author:** Agent
**Created:** 2026-03-01
**Last Updated:** 2026-03-03
**Linear:** REV-39
**Parent:** REV-5
**Assigned Agent:** Claude Code
**Depends on:** REV-40 (Server Actions) ✅ Completed, REV-38 (공유 codex UI 컴포넌트) ✅ Completed
**Related Spec:** `docs/DESIGN.md`, `docs/ARCHITECTURE.md`
**Design Reference:** `docs/design/revis-editor-codex.jsx` (UI 프로토타입 — 사이드바 codex 관련 부분)

## Goal

에디터 우측 사이드바에서 코덱스 **빠른 검색 + 카드 미리보기 + 상세 패널**을 구현한다.

- 사이드바 검색바에서 설정 키워드 검색
- 검색 결과 카드 미리보기 (카테고리 색상, 이름, 등급)
- 카드 클릭 → 슬라이드업 상세 패널 (현재 상태, 스킬, 말투, 관계, 고정 프로필)
- 에디터 텍스트 내 엔티티 하이라이트 (설정 이름 감지 → 점선 밑줄 → 클릭 시 사이드바 패널 열기)
- 텍스트 선택 → 플로팅 바 → "설정 등록" (카테고리 선택 → 빠른 등록)

## Context

- `docs/design/revis-editor-codex.jsx`에 에디터 + 사이드바 전체 UI 프로토타입 존재.
- 에디터 UI는 `features/editor/ui/components/`에 이미 구현됨: 3-패널 레이아웃, 타이틀 바, 에디터 본문, 사이드바 (`assistant-sidebar.tsx`), 풋터.
- 사이드바는 현재 3탭 구조(코덱스/모순/복선)이며, **코덱스 탭은 하드코딩된 placeholder 데이터**(김서연, 파멸의 검)로만 표시됨. 실제 서버 데이터 연동 및 검색 기능은 미구현.
- **아키텍처 제약:** `features/editor/`에서 `features/codex/`를 직접 import할 수 없음. 공유 컴포넌트는 `core/`에 두거나, **앱 레벨 조합**(page.tsx)에서 두 feature의 컴포넌트를 함께 사용.
- Tiptap 에디터가 이미 구현되어 있으므로, 엔티티 하이라이트는 Tiptap extension 또는 decoration으로 구현.
- Tiptap 에디터 현재 extension: `StarterKit`, `Underline`, `TextAlign`, `Placeholder`, `Typography` — entity highlight extension 미등록.

### 의존성 현황 (2026-03-03 확인)

| 의존성 | 상태 | 비고 |
|--------|------|------|
| REV-40 Server Actions | ✅ Completed | `searchCodexEntriesAction`, `getCodexEntryAction`, `quickCreateEntryAction`, `semanticSearchCodexAction` 모두 구현됨 (`src/features/codex/actions.ts`) |
| REV-38 공유 codex UI | ✅ Completed | 코덱스 카드 UI, 모달, 검색 프론트엔드 구현됨 (커밋 `16839c4`, `642771e`) |

### 기존 인프라 현황

- **Server Actions (사용 가능):**
  - `searchCodexEntriesAction` — 키워드 검색 (Step 1에서 사용)
  - `getCodexEntryAction` — 엔트리 상세 조회 (Step 2에서 사용)
  - `quickCreateEntryAction` — 빠른 등록 (Step 5에서 사용)
  - `semanticSearchCodexAction` — 시맨틱 검색 (REV-41 완료 후 전환용)
- **사이드바 (`assistant-sidebar.tsx`):**
  - 3탭 구조 존재하나 `CodexPanel()`은 하드코딩 placeholder
  - Step 3에서 실제 codex 컴포넌트로 교체 필요
- **에디터 page.tsx:**
  - 현재 `work`, `episode`, `episodes`만 fetch — codex 데이터 fetch 미포함
  - `EditorPageContent`에 `codexSidebar` slot/prop 없음

## Non-Goals

- 모순 검출 피드 (contradiction feed) — 별도 이슈
- AI 제안 피드 (suggestion feed) — 별도 이슈
- 교정 피드 (proofreading feed) — 별도 이슈
- 코덱스 CRUD (등록/수정/삭제) 전체 모달 — REV-38 (이 이슈에서는 텍스트 선택 → 빠른 등록만)
- 시맨틱(벡터) 검색 — REV-41 (이 이슈에서는 키워드 검색)

## Approach

- **Cross-feature 조합 전략:**
  - codex 관련 사이드바 컴포넌트는 `features/codex/ui/components/`에 생성
  - 에디터 페이지(`app/(auth-editor)/editor/[workId]/[episodeId]/page.tsx`)에서 양쪽 feature 컴포넌트를 조합
  - 에디터 사이드바에서 codex 컴포넌트를 받아 렌더링하는 slot/children 패턴 사용
- **Tiptap 엔티티 하이라이트:**
  - Tiptap decoration 기반: 코덱스 엔티티 이름 목록을 받아 텍스트에서 매칭 → 점선 밑줄 decoration 적용
  - 클릭 이벤트: 매칭된 엔티티 클릭 시 콜백 → 사이드바 패널 열기
- **텍스트 선택 플로팅 바:**
  - 에디터 내 텍스트 선택 시 마우스 위치에 플로팅 바 표시
  - "설정 등록" 클릭 → 카테고리 선택 드롭다운 → Server Action으로 빠른 등록
- **검색:** MVP에서는 키워드 검색 (REV-40의 `searchCodexEntriesAction`). 시맨틱 검색은 REV-41 완료 후 전환.

## Design Reference Summary (from `revis-editor-codex.jsx`)

프로토타입의 사이드바 코덱스 관련 UI:

### 사이드바 검색
- 상단 검색바 (⌘K 단축키)
- 검색 결과: 카테고리 색상 왼쪽 보더 + 이름 + 등급 + 첫 번째 dynamic 속성

### 코덱스 슬라이드업 패널 (사이드바 하단 55%)
- 드래그 핸들 (작은 바)
- 헤더: 뒤로가기 + 카테고리 dot + 이름 + 등급
- **현재 상태** (dynamic attributes): key-value 테이블
- **스킬** 칩 목록 (보라색)
- **말투** 인용 (코랄 왼쪽 보더)
- **관계** 목록 (클릭 → 해당 엔티티로 전환)
- **고정 프로필** (접기/펼치기): static attributes
- Footer: 등장 범위 + 마지막 수정 시간

### 에디터 내 엔티티 하이라이트
- 코덱스 엔티티 이름이 텍스트에서 감지되면 해당 색상의 점선 밑줄
- 호버: 배경색 미세 변경 + 밑줄 실선 전환
- 클릭: 사이드바에서 해당 엔티티 패널 열기

### 텍스트 선택 플로팅 바
- 선택 텍스트 위에 검은 배경 라운드 바
- 버튼: "설정 등록" (+ 아이콘), "메모", "검색"
- "설정 등록" 클릭 시 카테고리 선택 드롭다운 (5개 카테고리, 색상 dot)
- 카테고리 선택 → 토스트 ""{text}" → {카테고리} 등록"

### 검출 엔티티 목록 (피드 비어있을 때)
- "이 회차 등장 설정 · N" 라벨
- 감지된 코덱스 엔티티를 컴팩트 카드로 나열
- 클릭 → 코덱스 패널 열기

## Progress Summary

| Step | 설명 | 상태 | 비고 |
|------|------|------|------|
| 1 | 코덱스 사이드바 검색 컴포넌트 | ✅ Done | `codex-sidebar-content.tsx`, `codex-search-result-card.tsx` 생성. 클라이언트 사이드 즉시 검색 (이름/설명/속성/관계 속성 + 링크 확장) |
| 2 | 코덱스 슬라이드업 패널 | ✅ Done | `codex-entry-slide-panel.tsx` 생성. 캐시된 데이터에서 즉시 파생 (서버 재호출 없음) |
| 3 | 에디터 사이드바 codex 모드 통합 | ✅ Done | placeholder 제거, ReactNode slot 패턴, ⌘K 단축키, page.tsx 조합 |
| 4 | 에디터 텍스트 엔티티 하이라이트 | ⬜ Not Started | Phase B — `entity-highlight-extension.ts` 미생성 |
| 5 | 텍스트 선택 플로팅 바 | ⬜ Not Started | Phase B — `text-selection-bar.tsx` 미생성 |
| 6 | 검출 엔티티 목록 | ⬜ Not Started | Phase B — `detected-entities-list.tsx` 미생성 |
| 7 | 테스트 추가 | ✅ Done | 3개 테스트 파일 (31 tests), 에러 경로 포함 |
| 8 | 검증 및 Linear 업데이트 | ⬜ Partial | typecheck/lint/test 모두 통과 (566 tests). 브라우저 수동 테스트 및 Linear 업데이트 미완료 |

## Steps

### 1. [x] 코덱스 사이드바 검색 컴포넌트

- **Affected files:**
  - Created: `src/features/codex/ui/components/codex-sidebar-content.tsx` (오케스트레이터 — 검색 + 결과 + 패널 상태 관리)
  - Created: `src/features/codex/ui/components/codex-search-result-card.tsx`
- **Implementation Notes:**
  - 초기 설계에서 debounce + `searchCodexEntriesAction` 서버 호출 방식 → **클라이언트 사이드 즉시 검색으로 변경** (codex 페이지와 동일한 패턴)
  - 마운트 시 `listCodexEntriesAction` + `listEntryLinksAction` 1회 fetch → 이후 모든 검색/필터링은 `useMemo`로 즉시 파생
  - 3단계 검색: 직접 매칭 (이름/설명/속성) → 관계 속성 매칭 (link properties) → 링크 확장 (연결된 항목)
  - `relationContext` 표시: 확장된 결과에 "↳ 활빈당 · 직책: 두목" 형태의 연관 맥락 표시
  - `membershipSummary` 표시: 검색 없이 기본 목록에서 캐릭터의 소속 요약 (예: "활빈당 (두목)")
  - `linkCount` 배지: 관계 수 표시
- **Acceptance:** ✅ 모두 충족

### 2. [x] 코덱스 슬라이드업 패널 (사이드바 내)

- **Affected files:**
  - Created: `src/features/codex/ui/components/codex-entry-slide-panel.tsx`
  - Modified: `app/globals.css` (slide-up-panel 애니메이션 추가)
- **Implementation Notes:**
  - 초기 설계의 per-entry `getCodexEntryAction` + `listEntryLinksAction` 서버 호출 → **캐시된 `allEntries`/`allLinks`에서 `useMemo`로 즉시 파생** (0ms 패널 열기)
  - 관계 섹션에 link property 세부 표시: `stringifyRelationProperty` (직책/숙련도/상태)
  - 관계 라벨: `relation-presets.ts`의 preset label/reverseLabel 사용
  - `CollapsibleSection` 재사용 (고정 프로필 접기/펼치기)
  - CSS `@keyframes slide-up-panel` + `prefers-reduced-motion` 대응
- **Acceptance:** ✅ 모두 충족

### 3. [x] 에디터 사이드바 codex 모드 통합

- **Affected files:**
  - Modified: `app/(auth-editor)/editor/[workId]/[episodeId]/page.tsx` — `CodexSidebarContent` import + `codexSidebar` prop 전달
  - Modified: `src/features/editor/ui/components/assistant-sidebar.tsx` — placeholder `CodexPanel()` 제거, `codexContent: ReactNode` slot 추가, 코덱스 탭 배지 제거
  - Modified: `src/features/editor/ui/components/editor-page-content.tsx` — `codexSidebar` prop 추가, ⌘K 핸들러 추가
  - Modified: `src/features/editor/ui/components/assistant-sidebar.test.tsx` — placeholder 제거에 맞춘 테스트 업데이트
  - Modified: `src/features/codex/ui/components/category-icon.tsx` — `getCategoryHexColor()` 추가
- **Implementation Notes:**
  - **ReactNode slot 패턴**: `page.tsx`(Server Component)에서 `CodexSidebarContent`를 인스턴스화 → `EditorPageContent` → `AssistantSidebar`로 전달. cross-feature import 없음.
  - **데이터 흐름**: 완전 클라이언트 — `CodexSidebarContent`가 마운트 시 Server Actions 직접 호출 (page.tsx에서 서버 사이드 fetch 없음)
  - **⌘K 단축키**: focusMode 해제 → 사이드바 열기 → codex 탭 전환 → `CustomEvent("codex-search-focus")` dispatch
- **Acceptance:** ✅ 모두 충족

### 4. [ ] 에디터 텍스트 엔티티 하이라이트

- **Affected files:**
  - Create: `src/features/codex/ui/components/entity-highlight-extension.ts` (Tiptap extension 또는 decoration plugin)
  - Edit: `src/features/editor/ui/components/tiptap-editor.tsx` (extension 등록)
- **Scope:**
  - **EntityHighlightExtension (Tiptap Decoration 기반):**
    - 입력: 코덱스 엔티티 이름 목록 `Array<{ id: string; name: string; aliases?: string[]; color: string }>`
    - 동작:
      1. 에디터 content 텍스트에서 엔티티 이름 매칭 (긴 이름 우선)
      2. 매칭 위치에 Decoration 적용 (점선 밑줄, 엔티티 색상)
      3. 호버 시 배경색 미세 변경 + 밑줄 실선 전환 (CSS)
      4. 클릭 시 `onEntityClick(entityId)` 콜백
    - 성능: 에디터 content 변경 시 debounced 재계산 (500ms)
    - 스타일 (프로토타입 `.ent` 클래스):
      ```css
      .ent {
        color: var(--ec);
        border-bottom: 1.5px dotted color-mix(in srgb, var(--ec) 30%, transparent);
        cursor: pointer;
        border-radius: 2px;
        padding: 0 1px;
        transition: background 0.12s;
      }
      .ent:hover {
        background: color-mix(in srgb, var(--ec) 8%, transparent);
        border-bottom-style: solid;
      }
      ```
  - **Cross-feature 제약:**
    - extension 파일은 `features/codex/`에 위치 (codex 도메인)
    - `tiptap-editor.tsx` (features/editor/)에서 extension을 직접 import하면 cross-feature import 위반
    - **해결:** extension을 page.tsx에서 import 후 editor에 props로 전달. 또는 extension을 `core/`로 승격
    - **추천:** extension은 범용적이므로 `core/ui/editor/` 또는 page-level 조합으로 해결
- **Acceptance:**
  - 코덱스 엔티티 이름이 에디터 텍스트에서 점선 밑줄로 표시
  - 클릭 시 사이드바 코덱스 패널 열림
  - 성능: 타이핑 시 눈에 띄는 지연 없음

### 5. [ ] 텍스트 선택 플로팅 바

- **Affected files:**
  - Create: `src/features/codex/ui/components/text-selection-bar.tsx`
  - Create: `src/features/codex/ui/components/category-picker-dropdown.tsx`
- **Scope:**
  - **TextSelectionBar:**
    - 에디터 내 텍스트 선택 시 선택 영역 위에 플로팅 바 표시
    - 표시 조건: 선택 텍스트 2~30자, 에디터 영역 내
    - 위치: 선택 영역의 중앙 위 (scroll offset 보정)
    - 버튼: "설정 등록" (+ 아이콘), "메모" (placeholder), "검색"
    - 선택 해제 시 자동 숨김
    - 애니메이션: slideUp
  - **"설정 등록" 흐름:**
    1. 클릭 → CategoryPickerDropdown 표시
    2. 카테고리 선택 → `createCodexEntryAction({ name: selectedText, category })` 호출
    3. 성공 → 토스트 `""{text}" → {카테고리} 등록"`
    4. 바 닫힘
  - **"검색" 흐름:**
    1. 클릭 → 사이드바 검색바에 선택 텍스트 입력
    2. 사이드바가 닫혀 있으면 열기
    3. 검색 인풋에 포커스
  - **CategoryPickerDropdown:**
    - 바 아래에 표시되는 작은 드롭다운
    - 5개 카테고리 (색상 dot + 라벨)
    - 클릭 → 등록 실행
- **Acceptance:**
  - 텍스트 선택 시 플로팅 바가 올바른 위치에 표시
  - "설정 등록" → 카테고리 선택 → 빠른 등록 동작
  - "검색" → 사이드바 검색 연동

### 6. [ ] 검출 엔티티 목록 (빈 피드 상태)

- **Affected files:**
  - Create: `src/features/codex/ui/components/detected-entities-list.tsx`
- **Scope:**
  - 사이드바 피드가 비어있을 때 표시 (Phase 1에서는 항상 비어있음 — 모순/제안 피드가 아직 없으므로)
  - "이 회차 등장 설정 · N" 라벨
  - 현재 에피소드 텍스트에서 감지된 코덱스 엔티티를 컴팩트 카드로 나열
  - 감지 로직: 에디터 텍스트 내 코덱스 entry name 매칭 (엔티티 하이라이트와 동일 로직 재사용)
  - 카드 클릭 → 코덱스 패널 열기
- **Acceptance:**
  - 에피소드에 등장하는 설정 목록이 표시
  - 카드 클릭으로 상세 패널 열림

### 7. [x] 테스트 추가 (Phase A 범위)

- **Affected files:**
  - Created: `src/features/codex/ui/components/__tests__/codex-sidebar-content.test.tsx` (10 tests)
  - Created: `src/features/codex/ui/components/__tests__/codex-search-result-card.test.tsx` (11 tests)
  - Created: `src/features/codex/ui/components/__tests__/codex-entry-slide-panel.test.tsx` (10 tests)
- **Coverage:**
  - **CodexSidebarContent:** 마운트 fetch, 이름/속성/관계 속성 검색, 링크 확장, 관계 맥락 표시, 캐시 기반 패널 열기, 빈 결과, 패널 닫기 후 검색어 보존
  - **CodexSearchResultCard:** 이름/등급/필드 미리보기, 카테고리 borderLeft 색상, onClick 콜백, linkCount 배지, membershipSummary, relationContext 우선순위
  - **CodexEntrySlidePanel:** 헤더 렌더링, 로딩 스피너, 뒤로가기 콜백, quick status 필드, 말투 조건부 렌더링, 관계 클릭, 빈 관계 메시지, 관계 속성 세부 표시, 관계 실패 메시지
  - Phase B 컴포넌트 테스트 (TextSelectionBar, EntityHighlight)는 해당 구현 시 추가
- **Acceptance:** ✅ 31 tests 전부 통과, 에러 경로 포함

### 8. [ ] 검증 및 Linear 업데이트

- **Scope:**
  - `pnpm typecheck && pnpm lint && pnpm test` 통과 확인
  - 브라우저에서 전체 흐름 수동 테스트:
    1. 에디터 열기
    2. 사이드바에서 "김도현" 검색 → 결과 표시
    3. 결과 클릭 → 슬라이드업 패널 표시 (현재 상태, 스킬, 말투, 관계)
    4. 관계 "이서연" 클릭 → 패널 전환
    5. 에디터 텍스트에서 "김도현" → 점선 밑줄 표시
    6. "김도현" 클릭 → 사이드바 패널 열기
    7. 텍스트 선택 → 플로팅 바 → "설정 등록" → 카테고리 선택 → 등록
    8. "코덱스 전체 보기" 클릭 → 코덱스 페이지 이동
  - Linear REV-39에 Verification 코멘트 기록
- **Acceptance:**
  - CI 게이트 통과
  - 프로토타입과 동일한 UX 흐름
  - 기존 에디터 기능 regression 없음

## Acceptance Criteria (Overall)

- [ ] 에디터 사이드바에서 코덱스 키워드 검색이 동작한다.
- [ ] 검색 결과 카드 클릭 시 슬라이드업 상세 패널이 표시된다.
- [ ] 상세 패널에서 현재 상태, 스킬, 말투, 관계가 프로토타입과 동일하게 표시된다.
- [ ] 에디터 텍스트에서 코덱스 엔티티 이름에 점선 밑줄이 표시된다.
- [ ] 엔티티 클릭 시 사이드바 코덱스 패널이 열린다.
- [ ] 텍스트 선택 시 플로팅 바가 표시되고, "설정 등록"으로 빠른 등록이 가능하다.
- [ ] 기존 에디터 기능 (자동저장, 버전, 포모도로 등)에 regression이 없다.
- [ ] Cross-feature import 없음 (page-level 조합 패턴 사용).
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test` 모두 통과한다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-01 | Cross-feature 조합: page.tsx에서 양쪽 feature 컴포넌트 import | ARCHITECTURE.md의 "no cross-feature imports" 준수. Server Component인 page.tsx는 모든 feature를 import 가능 |
| 2026-03-01 | 엔티티 하이라이트: Tiptap decoration 기반 | ProseMirror decoration은 에디터 content를 수정하지 않고 시각적 표시만 추가. 성능 우수 |
| 2026-03-01 | MVP 검색: 키워드만 (REV-41 시맨틱 검색 완료 후 전환) | 시맨틱 검색 의존 없이 먼저 출시 가능. 검색 Action 인터페이스만 맞추면 전환 용이 |
| 2026-03-01 | 엔티티 extension 위치: `features/codex/`에 구현, page에서 props 전달 | 엔티티 하이라이트는 codex 도메인 로직 (엔티티 이름 매칭). editor는 extension을 props로 받아 등록만 함 |
| 2026-03-03 | Status review: 모든 dependency 완료 확인, 구현 착수 가능 | REV-40 Server Actions 완료, REV-38 codex UI 완료. assistant-sidebar.tsx에 3탭 구조 이미 존재 (placeholder) |
| 2026-03-03 | Step 3 구체화: `assistant-sidebar.tsx`의 placeholder `CodexPanel()` 교체 방식 | 기존 탭 구조를 유지하면서 `CodexPanel()`만 실제 검색+패널 컴포넌트로 교체. 모드 전환 risk 해소 |
| 2026-03-03 | 검색 방식 변경: debounce + 서버 검색 → 클라이언트 사이드 즉시 검색 | 서버 검색(300ms debounce + 네트워크 왕복)이 체감 속도에서 코덱스 페이지 대비 열등. 전체 entries/links를 1회 fetch 후 `useMemo`로 즉시 파생하면 0ms 검색 가능. 코덱스 페이지(`use-codex-filters.ts`, `codex-header.tsx`)와 동일한 패턴 |
| 2026-03-03 | 패널 데이터: per-entry 서버 호출 → 캐시 기반 파생 | `getCodexEntryAction` + `listEntryLinksAction` per-entry 호출 시 패널 열 때마다 서버 왕복 필요. 이미 fetch된 `allEntries`/`allLinks`에서 `useMemo`로 파생하면 즉시 패널 열기 가능 |
| 2026-03-03 | 3단계 검색 구현: 직접 매칭 → 관계 속성 매칭 → 링크 확장 | 코덱스 페이지의 `codex-header.tsx` 드롭다운 + `use-codex-filters.ts` 링크 확장 패턴을 사이드바에 통합. 관계 속성 검색 (예: "두목"으로 홍길동 찾기)과 맥락 표시 (↳ subtitle) 추가 |
| 2026-03-03 | 파일 구조: `codex-sidebar-search.tsx` 대신 `codex-sidebar-content.tsx` 오케스트레이터 | 검색 인풋, 결과 목록, 패널을 하나의 오케스트레이터에서 관리. 별도 SearchInput 컴포넌트 불필요 (인풋이 단순하여 inline 처리) |

## Risks & Open Questions

- [ ] Tiptap decoration 성능 — 긴 텍스트(6,000자+)에서 많은 엔티티(50개+) 매칭 시 debounce 전략 필요
- [ ] 에디터 텍스트에서 부분 이름 매칭 문제: "도현"은 "김도현"과 다른 엔티티? → 이름 + aliases 지원 필요 (attributes에 aliases 추가 고려)
- [ ] 플로팅 바 위치 계산: 스크롤 오프셋 + 에디터 영역 경계 보정 필요 (프로토타입에서 `scrollTop` 보정 참조)
- [x] ~~사이드바 모드 전환: 기존 assistant 모드 + codex 모드를 어떻게 전환할지~~ → **해결됨:** 이미 3탭 구조(코덱스/모순/복선)로 구현되어 있음 (`assistant-sidebar.tsx`). 코덱스 탭 내부만 실제 데이터로 교체하면 됨.
- [x] ~~에디터 page.tsx가 이미 복잡~~ → **해결됨:** codex 데이터를 page.tsx에서 서버 fetch하지 않음. `CodexSidebarContent`가 클라이언트에서 자체 fetch하므로 page.tsx 복잡도 증가 최소화 (JSX 1줄 추가)
- [x] ~~`assistant-sidebar.tsx`의 placeholder `CodexPanel()` 교체 시 다른 placeholder 영향~~ → **해결됨:** `ContradictionPanel()`과 `ForeshadowPanel()` placeholder는 그대로 유지. codex 탭만 `codexContent` ReactNode slot으로 교체

## Rollback Plan

- 코드 revert로 즉시 복구
- 에디터 page.tsx에서 codex 관련 코드만 제거하면 이전 상태 복원
- Tiptap extension 미등록하면 엔티티 하이라이트 비활성화
- DB 변경 없음 (프론트엔드 전용)

## Note: Git History Clarification

REV-39 태그가 붙은 기존 커밋(`8649c42`, `8bc0458`, `21d055a`, `70df243`)은 **코덱스 페이지 UX 오버홀**(테이블 뷰, Link 네비게이션 등)과 관련된 작업이며, 이 계획서의 범위(에디터 사이드바 코덱스 검색)와는 별개의 작업이다. 해당 작업은 이후 REV-42/REV-43으로 재분류되었다.
