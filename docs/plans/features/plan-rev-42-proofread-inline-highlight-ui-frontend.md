# REV-42 교정 결과 인라인 하이라이트 + 수락/거절 UI (Frontend)

**Status:** In Progress
**Author:** Agent
**Created:** 2026-03-06
**Last Updated:** 2026-03-06
**Linear:** REV-42
**Parent:** REV-6
**Depends On:** REV-43 (Backend pipeline)
**Related Spec:** `docs/revis-backend-plan.md` (Section 10), `docs/DESIGN.md`, `docs/ARCHITECTURE.md`

## Goal

에디터에서 "교정" 버튼 → 로딩 → 교정 결과 인라인 하이라이트 → 각 교정에 수락/거절 → 수락 시 원고 즉시 반영하는 전체 프론트엔드 플로우를 구현한다.

- 교정 결과를 에디터 본문에 인라인 하이라이트 (밑줄 + 배경색)로 표시
- 하이라이트 클릭 시 교정 제안 툴팁 (원문 → 수정안, 수락/거절 버튼)
- 교정 결과 요약 패널 (사이드바 또는 하단)
- 수락한 교정이 원고에 즉시 반영 (에디터 + 서버)
- 전체 수락 / 전체 거절 일괄 액션

## Context

- 에디터: Tiptap (ProseMirror) 기반, `src/features/editor/` 에 구현됨
- 에디터 툴바: `editor-toolbar.tsx` — 여기에 "교정" 버튼 추가
- 어시스턴트 사이드바: `assistant-sidebar.tsx` — 현재 codex/contradiction/foreshadow 3탭. 교정 요약 패널을 별도 UI로 추가하거나 사이드바 탭 확장
- Server Actions: REV-43에서 `requestProofreadAction`, `getProofreadJobAction`, `applyCorrectionAction`, `applyAllCorrectionsAction` 구현 예정
- 디자인 토큰: `--coral` (accent), `--info` (교정 하이라이트에 활용), `--error`/`--warning`/`--success`
- 2026-03-06 기준 선행 브리지 구현 완료: 에디터 툴바에서 `requestProofreadAction()`을 호출할 수 있고, 요청 전 최신 원고 저장 + 30,000자 초과 warning/toast 표시까지는 연결됨. 인라인 하이라이트/polling/result panel은 아직 미구현.

## Non-Goals

- 교정 파이프라인 (LLM, 예외 규칙) — REV-43
- 실시간 타이핑 중 인라인 교정 (문단 완성 시점 체크) — Phase 2
- 교정 히스토리 (과거 교정 결과 목록) — Phase 2
- 교정 설정 (예외 규칙 커스터마이징) — Phase 2

## Approach

Tiptap의 Decoration 시스템을 사용하여 교정 위치에 인라인 하이라이트를 렌더링한다. 교정 상태는 React state로 관리하고, 수락/거절 액션은 Server Actions를 통해 서버에 반영한다.

**핵심 설계:**

1. **Tiptap Decoration Plugin** — 교정 결과의 좌표(`paragraphIndex` + `startOffset` + `endOffset`)를 ProseMirror `Decoration.inline`으로 변환
2. **Floating Tooltip** — 하이라이트 클릭/호버 시 교정 상세 + 수락/거절 버튼 표시
3. **교정 상태 관리** — `useProofread` 훅으로 잡 생성 → 폴링 → 결과 표시 → 수락/거절 라이프사이클 관리
4. **수락 시 에디터 반영** — Tiptap transaction으로 텍스트 치환 + Server Action으로 서버 반영

```
features/proofread/ui/
├── components/
│   ├── proofread-button.tsx          — 툴바 교정 버튼
│   ├── proofread-decoration-plugin.ts — Tiptap Decoration 플러그인
│   ├── correction-tooltip.tsx         — 교정 제안 플로팅 툴팁
│   ├── proofread-summary-panel.tsx    — 교정 결과 요약 패널
│   └── proofread-progress-overlay.tsx — 교정 진행 중 오버레이
└── hooks/
    └── use-proofread.ts              — 교정 라이프사이클 훅
```

## Steps

### 1. [ ] **Proofread Hook — 교정 라이프사이클 관리**

교정 요청부터 결과 표시까지의 전체 상태를 관리하는 커스텀 훅을 구현한다.

- Affected files:
  - `src/features/proofread/ui/hooks/use-proofread.ts` (신규)
  - `src/features/proofread/ui/hooks/use-proofread.dom.test.ts` (신규)
  - `src/features/proofread/types.ts` (신규)
- State machine:
  ```
  idle → requesting → polling → displaying → idle
                                    ↓
                              applying (수락 처리 중)
  ```
- Interface:
  ```typescript
  interface UseProofreadOptions {
    workId: string;
    episodeId: string;
  }

  interface UseProofreadReturn {
    state: ProofreadState; // "idle" | "requesting" | "polling" | "displaying" | "error"
    corrections: Correction[];
    skipped: SkippedItem[];
    stats: ProofreadStats | null;
    activeCorrection: Correction | null;

    requestProofread: () => void;
    acceptCorrection: (correctionId: string) => void;
    rejectCorrection: (correctionId: string) => void;
    acceptAll: () => void;
    rejectAll: () => void;
    setActiveCorrection: (correctionId: string | null) => void;
    dismiss: () => void;
  }
  ```
- Polling: 2초 간격으로 `getProofreadJobAction` 호출, `completed`/`failed` 시 중단
- Acceptance: 상태 전이 테스트, 폴링 시작/중단 테스트, 수락/거절 후 corrections 리스트 업데이트

### 2. [ ] **Tiptap Decoration Plugin — 인라인 하이라이트**

교정 위치에 ProseMirror Decoration을 그리는 Tiptap 플러그인을 구현한다.

- Affected files:
  - `src/features/proofread/ui/components/proofread-decoration-plugin.ts` (신규)
- Logic:
  ```
  1. corrections 배열을 받아 각 correction의 location을 ProseMirror pos로 변환
     - paragraphIndex → doc의 n번째 paragraph 노드 찾기
     - startOffset/endOffset → 해당 paragraph 내 텍스트 offset → 절대 pos 변환
  2. Decoration.inline(from, to, { class, style, data-correction-id }) 생성
  3. 심각도별 스타일:
     - error: 빨간 물결 밑줄 + rgba(220, 38, 38, 0.06) 배경
     - suggestion: 파란 점선 밑줄 + rgba(59, 130, 246, 0.06) 배경
     - style: 보라 점선 밑줄 + rgba(168, 85, 247, 0.04) 배경
  4. 활성 교정(클릭된 것)은 더 진한 배경 + 실선 밑줄
  ```
- Edge cases:
  - correction 위치가 현재 doc과 불일치 (stale) → 해당 decoration skip + 경고
  - 겹치는 corrections → z-index로 우선순위 처리
- Acceptance: 정확한 pos 변환 테스트, stale correction 무시 테스트

### 3. [ ] **Correction Tooltip — 교정 제안 플로팅 UI**

하이라이트 클릭 시 표시되는 교정 상세 툴팁을 구현한다.

- Affected files:
  - `src/features/proofread/ui/components/correction-tooltip.tsx` (신규)
  - `src/features/proofread/ui/components/correction-tooltip.test.tsx` (신규)
- UI spec:
  ```
  ┌─────────────────────────────────┐
  │ [spelling 아이콘] 맞춤법         │
  │                                 │
  │  "됬다" → "됐다"                │
  │                                 │
  │  이유: '되었다'의 줄임말은       │
  │  '됐다'로 씁니다.               │
  │                                 │
  │  [수락 ✓]  [거절 ✕]            │
  └─────────────────────────────────┘
  ```
- Positioning: 하이라이트된 텍스트의 바로 아래에 표시, 화면 밖으로 나가면 위로 flip
- Design tokens:
  - 배경: `var(--surface)`, 테두리: `var(--border-light)`, 그림자: `shadow-lg`
  - 수락 버튼: `var(--success)` 계열
  - 거절 버튼: `var(--ink-muted)` 계열
  - correction type별 아이콘 + 라벨 색상
- Acceptance: 렌더링 테스트, 수락/거절 콜백 호출 테스트, 키보드 접근성 (Tab, Enter, Esc)

### 4. [ ] **Proofread Button — 툴바 교정 버튼**

에디터 툴바에 "교정" 버튼을 추가한다.

- Affected files:
  - `src/features/editor/ui/components/editor-toolbar.tsx` (수정)
  - `src/features/proofread/ui/components/proofread-button.tsx` (신규)
- UI spec:
  - 위치: 툴바 오른쪽 영역 (설정/내보내기 앞)
  - 아이콘: `SpellCheck` (lucide) + "교정" 라벨
  - 상태별 표시:
    - idle: 기본 스타일
    - requesting/polling: 스피너 애니메이션 + "교정 중..." 텍스트
    - displaying: 활성 스타일 (coral 배경) + 교정 건수 뱃지
    - error: 에러 아이콘 + 툴팁
  - 클릭: `requestProofread()` 호출 (idle 상태) 또는 `dismiss()` (displaying 상태)
- Acceptance: 상태별 렌더링 테스트, 클릭 이벤트 테스트

### 5. [ ] **Proofread Summary Panel — 교정 결과 요약**

교정 결과를 리스트로 보여주는 요약 패널을 구현한다.

- Affected files:
  - `src/features/proofread/ui/components/proofread-summary-panel.tsx` (신규)
  - `src/features/proofread/ui/components/proofread-summary-panel.test.tsx` (신규)
- UI spec:
  ```
  ┌─────────────────────────────────────┐
  │ 교정 결과                    [닫기] │
  │                                     │
  │ 오류 5건 · 제안 3건 · 건너뜀 2건    │
  │                                     │
  │ [전체 수락]  [전체 거절]            │
  │─────────────────────────────────────│
  │ ● "됬다" → "됐다"           [수락]  │
  │ ● "할수있다" → "할 수 있다"  [수락]  │
  │ ● "로써" → "로서"           [수락]  │
  │ ...                                 │
  │─────────────────────────────────────│
  │ 건너뜀:                             │
  │ ○ "으아아아아" (의도적 감탄사)       │
  │ ○ "쿠쾅쾅쾅" (효과음)              │
  └─────────────────────────────────────┘
  ```
- 위치: 에디터 하단 슬라이드업 패널 또는 사이드바 오버레이 (에디터 레이아웃에 맞춰 결정)
- 각 교정 항목 클릭 → 에디터에서 해당 위치로 스크롤 + 하이라이트 활성화
- 수락/거절된 항목은 시각적으로 구분 (취소선, 흐림)
- Acceptance: 리스트 렌더링, 클릭 → 스크롤 연동, 전체 수락/거절 테스트

### 6. [ ] **Proofread Progress Overlay — 진행 중 UI**

교정 요청 후 결과를 기다리는 동안의 진행 상태 UI를 구현한다.

- Affected files:
  - `src/features/proofread/ui/components/proofread-progress-overlay.tsx` (신규)
- UI spec:
  - 에디터 상단 또는 중앙에 반투명 오버레이
  - 스피너 + "교정 분석 중..." 메시지
  - 예상 시간: "약 10~15초"
  - 취소 버튼 (잡 cancel 지원 시)
  - 에디터 편집은 비활성화하지 않음 (교정은 스냅샷 기반으로 동작)
- Acceptance: 표시/숨김 전환, 취소 버튼 콜백 테스트

### 7. [ ] **Integration — 수락 시 에디터 반영 + 서버 동기화**

교정 수락 시 Tiptap 에디터 내용을 직접 수정하고, 서버에도 반영하는 통합 로직을 구현한다.

- Affected files:
  - `src/features/proofread/ui/hooks/use-proofread.ts` (수정)
  - `src/features/proofread/ui/components/proofread-decoration-plugin.ts` (수정)
- Logic:
  ```
  수락 클릭
    → Tiptap editor.chain().focus()
        .deleteRange({ from, to })
        .insertContentAt(from, suggestion)
        .run()
    → applyCorrectionAction({ workId, episodeId, correctionId, suggestion })
    → corrections 리스트에서 해당 항목 제거
    → 남은 corrections의 offset 재계산 (치환으로 인한 길이 변화)
    → Decoration 업데이트
  ```
- 전체 수락:
  ```
  corrections를 역순(뒤에서부터)으로 적용 → offset drift 방지
    → applyAllCorrectionsAction({ workId, episodeId, jobId })
    → 에디터에 일괄 반영
    → 모든 decoration 제거
  ```
- Optimistic update: 에디터는 즉시 반영, 서버 실패 시 undo
- Acceptance: 단건 수락 → 에디터 + 서버 반영, 일괄 수락, 서버 실패 시 롤백

### 8. [ ] **Editor Layout Integration — 기존 에디터에 교정 UI 연결**

교정 관련 컴포넌트를 기존 에디터 레이아웃에 통합한다.

- Affected files:
  - `src/features/editor/ui/components/editor-page-content.tsx` (수정)
  - `src/features/editor/ui/components/tiptap-editor.tsx` (수정)
  - `src/features/editor/ui/components/editor-toolbar.tsx` (수정)
- Integration points:
  - `editor-page-content.tsx`: `useProofread` 훅 초기화, props 배분
  - `tiptap-editor.tsx`: proofread decoration plugin 등록
  - `editor-toolbar.tsx`: ProofreadButton 추가
- Acceptance: 교정 플로우 E2E (버튼 클릭 → 진행 중 → 결과 표시 → 수락 → 반영)

## Acceptance Criteria (Overall)

- [ ] `pnpm typecheck` 통과
- [ ] `pnpm lint` 통과
- [ ] `pnpm test` 통과
- [ ] 에디터에서 "교정" 버튼 클릭 → 로딩 → 결과 하이라이트 표시
- [ ] 하이라이트 클릭 → 툴팁에 원문/수정안/이유 표시
- [ ] 수락 클릭 → 에디터 즉시 반영 + 서버 동기화
- [ ] 전체 수락 → 모든 교정 일괄 반영
- [ ] 건너뜀 항목 (의성어, 효과음) 별도 표시
- [ ] 교정 중 에디터 편집 가능 (비차단)
- [ ] Free 플랜 한도 초과 시 업그레이드 유도 UI
- [ ] 디자인 토큰 사용 (hardcoded 색상 없음)
- [ ] 키보드 접근성 (Tab으로 교정 간 이동, Enter로 수락)

## Decision Log

| Date       | Decision                                              | Rationale                                                      |
|------------|-------------------------------------------------------|----------------------------------------------------------------|
| 2026-03-06 | Tiptap Decoration으로 하이라이트 (mark 아님)           | 교정은 임시 표시이므로 doc 구조를 변경하지 않는 decoration이 적합 |
| 2026-03-06 | 교정 중 에디터 편집 차단하지 않음                       | 교정은 스냅샷 기반, 편집 차단은 UX 저해                         |
| 2026-03-06 | 요약 패널은 하단 슬라이드업 또는 사이드바 오버레이       | 어시스턴트 사이드바 탭 추가보다 독립 패널이 교정 맥락에 적합     |
| 2026-03-06 | 수락 시 에디터 먼저 반영 (optimistic) + 서버 후속       | 체감 속도 최적화, 실패 시 undo                                  |
| 2026-03-06 | 일괄 수락은 역순 적용                                  | offset drift 방지를 위해 뒤에서부터 적용                        |

## Risks & Open Questions

- [ ] ProseMirror pos 변환 정확도 — `paragraphIndex` → 실제 노드 pos 매핑이 ProseMirror 구조에 따라 복잡할 수 있음 → 프로토타입으로 검증
- [ ] 교정 중 사용자가 편집하면 좌표가 무효화됨 → 경고 메시지 + stale correction 감지로 대응
- [ ] Tiptap Decoration 성능 — 교정 건수가 많을 때 (100건+) 렌더링 성능 → 가상화 또는 뷰포트 내 decoration만 생성
- [ ] 교정 결과 요약 패널 위치 — 사이드바 탭 vs 하단 패널 → 디자인 확정 후 결정
- [ ] 모바일/태블릿에서의 툴팁 UX — 터치 환경에서 hover 불가 → tap으로 대체

## Rollback Plan

- `features/proofread/ui/` 디렉토리 제거
- `editor-toolbar.tsx`, `editor-page-content.tsx`, `tiptap-editor.tsx`에서 교정 관련 코드 revert
- 에디터 기존 기능에 영향 없음 (교정 UI는 완전히 부가적)
