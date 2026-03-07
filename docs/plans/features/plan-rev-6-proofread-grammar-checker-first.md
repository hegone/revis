# REV-6 교정 방향 전환 — MVP 범위 제외 결정 기록

**Status:** Descoped from Phase 1 MVP
**Author:** Agent
**Created:** 2026-03-06
**Last Updated:** 2026-03-07
**Linear:** REV-6
**Assigned Agent:** Codex CLI
**Related Spec:** `docs/revis-backend-plan.md`, `docs/ARCHITECTURE.md`, `docs/GOLDEN_PRINCIPLES.md`

## Goal

2026-03-07 결정 기준으로, 교정 기능은 **Phase 1 MVP 범위에서 제외**한다. 이 문서는 문법 검사기 전환 실험과 구현 결과를 보존하는 기록이며, 현재 목적은 다음과 같다.

- MVP launch criteria에서 proofread/맞춤법 교정 약속을 제거한다.
- 현재 브랜치의 proofread 구현은 shipping scope가 아니라 조사·실험 산출물로 취급한다.
- 재개 조건은 상용 라이선스가 명확한 공급자 확보 또는 제품 범위 재승인으로 제한한다.

## Context

- 기존 REV-43 방향의 구현 기준점은 `origin/main@9c901ed52c90f7330bca9593aa68c38d44722f8f`의 `src/core/types/proofread.ts`, `src/features/proofread/types.ts`, `src/features/proofread/services/proofread-service.ts`, `src/features/proofread/actions.ts`, `src/features/proofread/data/proofread-repository.ts` 슬라이스였고, `proofread` type `analysis_job` + LLM JSON 출력을 전제로 백엔드 파이프라인을 세우는 접근이었다.
- 최근 실제 교정 흐름을 붙여 본 결과, 작은 텍스트에서도 LLM 실행 시간과 응답 일관성이 제품 acceptance를 위협했다.
- proofread는 에디터 hot path에 가까운 기능이므로, 코덱스 추출/모순 스캔처럼 무거운 비동기 AI 기능과 같은 기준으로 다루기 어렵다.
- 공개 부산대 계열 검사기는 상업 SaaS에 바로 붙이기 어려운 라이선스 제약이 확인됐고, 즉시 조달 가능한 상용 대체 공급자도 확보되지 않았다.
- 이전 proofread 슬라이스(`origin/main@9c901ed52c90f7330bca9593aa68c38d44722f8f`)에서 코드로 존재했던 일부 개념은 재사용 가치가 있다:
  - `ProofreadResult` / `Correction` 좌표 계약
  - 교정 적용(action/apply) 흐름
  - `analysis_jobs` 기반 추적/저장 패턴
- 반면, LLM 프롬프트/JSON 스키마/좌표 보정에 의존하는 생성 단계는 이번 방향 전환에서 기준 구조로 유지하지 않는다.

## Non-Goals

- proofread 실험 브랜치 산출물을 이번 턴에서 되돌리거나 삭제하는 작업
- post-MVP 일정/마일스톤 확정
- 코덱스 추출, 모순 감지, 복선 관리의 구현 계획 변경
- 문체 제안, 리라이트, 설명 생성 같은 고차원 writing assistant 기능
- LLM fallback 경로 추가
- REV-43의 모든 산출물을 그대로 되살리는 작업
- 특정 문법 검사기 벤더를 지금 즉시 확정하는 것

## Current Disposition

- **MVP 결정:** proofread는 Phase 1 launch blocker나 완료 조건에서 제외한다.
- **코드 상태:** step1~4까지의 구현은 branch-local investigation artifact로 유지한다.
- **재개 조건:** 상용/라이선스 검토가 끝난 공급자 확보, 또는 post-MVP 제품 우선순위 재승인.
- **운영 원칙:** proofread 관련 UI/플랜/가격 약속은 MVP 문서와 Linear에서 모두 내린다.

## Approach

- **생성 엔진 교체:** proofread 결과 생성은 문법 검사기 어댑터가 담당한다. 문법 검사기의 원시 결과를 프로젝트의 `ProofreadResult` 계약으로 정규화한다.
- **결정적 예외 처리:** 웹소설 문체 예외(말줄임, 반복 감탄사, 의성어/의태어 등)는 프롬프트가 아니라 코드/규칙으로 판단한다.
- **계약 재사용:** 프론트엔드와 교정 적용 경로가 이미 기대하는 `paragraphIndex + startOffset + endOffset + original + suggestion` 구조는 유지한다.
- **레이어링 유지:** 외부 검사기 호출/파싱은 proofread feature 서비스 내부의 명시적 어댑터로 제한하고, UI는 계속 Server Action 또는 API boundary를 통해서만 호출한다.
- **추적은 유지, 생성은 단순화:** `analysis_jobs` 저장/조회가 여전히 유용하면 유지하되, LLM 전용 메타데이터와 프롬프트/토큰 중심 설계는 제거한다.
- **벤더 잠금 최소화:** 검사기 공급자 교체가 가능하도록 내부 표준 인터페이스를 먼저 정의한다.

## Decision Summary

- **선택:** proofread 기능을 Phase 1 MVP 범위에서 제외한다.
- **이유:** 상업 사용 가능한 공급자와 제품 acceptance를 동시에 만족시키는 경로가 현재 시점에 확보되지 않았다.
- **보존:** 지금까지의 adapter/service/UI 실험은 post-MVP 재검토용 기록으로 남긴다.
- **정리 원칙:** MVP 문서, 가격/로드맵, Linear 이슈는 더 이상 proofread를 launch promise로 다루지 않는다.

## Steps

> 아래 step1~4는 de-scope 이전에 진행된 실행 기록이다. step5~6은 MVP 작업으로 계속 진행하지 않는다.

### 1. [x] 문법 검사기 후보 조사 및 내부 계약 정의

- **Affected files/packages:**
  - Create: `docs/plans/2026-03-06-rev-6-proofread-engine-evaluation.md`
  - Note: 현재 브랜치에는 `src/core/types/proofread.ts` / `src/features/proofread/`가 없으므로, 계약 초안은 design note에 먼저 고정하고 step2에서 실제 boundary 파일로 옮긴다.
- **Scope:**
  - 한국어 문법 검사기 후보 2~3개 비교
  - 라이선스, self-host 가능 여부, 응답 속도, 오프셋 제공 여부, 호출 제한 확인
  - 내부 표준 인터페이스 초안 정의:
    - `check(text) -> raw findings[]`
    - finding -> `Correction | SkippedItem`
  - `ProofreadResult`에 꼭 필요한 필드와 검사기 원시 응답의 매핑 가능성 검증
- **Acceptance:**
  - [x] 후보별 장단점이 문서화됨
  - [x] 최소 1개 후보가 REV-6 acceptance를 검증할 PoC 1순위 후보로 선정되고, 남은 검증 항목이 문서화됨
  - [x] 프로젝트 내부 표준 인터페이스 초안이 정리됨
  - Note: `< 15초` latency와 실제 offset 호환성 증명은 step2/step5에서 닫는다.

### 2. [x] proofread 생성 엔진을 문법 검사기 기반 서비스로 재구성

- **Affected files/packages:**
  - Create or restore supporting owner: `src/core/types/analysis-job.ts`
  - Create or restore from upstream contract: `src/core/types/proofread.ts`
  - Create or restore from upstream contract: `src/features/proofread/types.ts`
  - Create: `supabase/migrations/20260307003000_rev6_create_proofread_job_reservation_rpc.sql`
  - Edit: `src/core/types/supabase.generated.ts`
  - Create or restore runtime dependency: `src/features/proofread/data/proofread-repository.ts`
  - Create: `src/features/proofread/data/proofread-repository.test.ts`
  - Create or restore from upstream contract: `src/features/proofread/services/proofread-service.ts`
  - Create: `src/features/proofread/services/<grammar-checker>-adapter.ts`
  - Create or restore from upstream contract: `src/features/proofread/actions.ts`
- **Scope:**
  - 텍스트/문단 인덱싱 후 검사기 호출
  - 검사기 원시 결과를 `ProofreadResult`로 정규화
  - provider가 주는 `begin_offset + length` 또는 동등한 span 정보를 `paragraphIndex + startOffset + endOffset`으로 결정적으로 변환
  - `바른` PoC에서는 top-level `revised_blocks`를 우선 action 대상으로 삼고, `origin.length === 0`인 block은 `origin.content.length` fallback으로 block span을 복원한다
  - span 정보 자체가 없는 provider는 MVP 후보에서 제외
  - `severity`, `type`, `reason`, `canAutoFix` 매핑 규칙 정의
  - LLM client / prompt import 제거
  - proofread job 생성은 사용자별 active job cap(`pending` + `running` <= 2)을 race-safe하게 지키는 DB reservation RPC로 고정한다
- **Acceptance:**
  - 하나의 본문 입력으로 결정적인 결과가 나온다
  - 생성 경로에서 OpenAI 호출이 사라진다
  - 기존 좌표 계약과 충돌하지 않는다

### 3. [x] 웹소설 문체 예외를 규칙 기반 skip 정책으로 구현

- **Affected files/packages:**
  - Create or Edit: `src/features/proofread/services/proofread-service.ts`
  - Create or Edit: `src/features/proofread/services/proofread-rules.ts`
  - Create: `src/features/proofread/services/proofread-rules.test.ts`
- **Scope:**
  - skip 대상 정의:
    - 반복 감탄사
    - 말줄임 파편
    - 순수 의성어/의태어 조각
    - 인터넷식 웃음/반복 자모 등
  - 일반 서술문/대사와 예외 문체를 구분하는 deterministic rule 정리
  - false skip 방지를 위한 테스트 데이터셋 확보
  - MVP는 `intentional_exclamation`, `ellipsis_fragment`, `onomatopoeia`, `mimetic_word`, `sound_effect`만 좁게 생성하고, `dialogue_style` / `intentional_short_sentence`는 더 강한 근거가 생길 때까지 보류한다
- **Acceptance:**
  - 예외 규칙이 프롬프트가 아니라 코드로 재현 가능하다
  - “일반 문장까지 전부 건너뜀” 같은 실패 모드가 테스트로 고정된다
  - 매핑 불가능한 span은 조용히 버리지 않고 실패로 처리한다

### 4. [x] 결과 저장/적용 경로를 새 엔진 기준으로 연결

- **Affected files/packages:**
  - Edit: `src/features/proofread/data/proofread-repository.ts`
  - Create or restore from upstream contract: `src/features/proofread/services/correction-applier.ts`
  - Create or restore from upstream contract: `src/features/proofread/actions.ts`
  - Edit: `src/features/editor/ui/components/assistant-sidebar.tsx`
  - Edit: `src/features/editor/ui/components/editor-page-presentation.tsx`
  - Create or Edit: `src/features/editor/ui/components/editor-page-content.tsx`
  - Create or Edit: proofread 결과 표시/수락/거절용 UI boundary files (현재 브랜치에는 기존 `use-proofread` hook이 없음)
- **Scope:**
  - 기존 `proofread` result 저장 계약을 유지할지, 더 단순한 저장 구조로 줄일지 결정
  - `applyCorrectionAction`이 새 생성 엔진 결과를 그대로 소비하도록 연결
  - stale result 보호, 좌표 불일치 보호, bulk apply 순서 보장 재검토
  - 현재 브랜치에는 proofread 결과 표시/수락/거절 UI가 없으므로, 버튼 요청만 있는 상태에서 결과 피드와 apply UX를 다시 세운다
  - 에디터 UI에는 엔진 변경이 새어 나오지 않도록 boundary 유지
  - 현재 브랜치 진행 상태:
    - `correction-applier` / apply actions / episode content write repository owner는 복원됨
    - toolbar의 교정 요청 버튼, proofread sidebar tab, 결과 피드, 수락/거절 기본 흐름이 복원됨
    - `triggerSaveOnly()`는 in-flight autosave를 기다리도록 바꿔 `saveState === "saving"` false failure를 막음
    - 로컬 거절 상태가 생기면 `applyAllCorrectionsAction`이 숨겨져 거절 항목이 다시 일괄 반영되지 않도록 UI에서 제한함
- **Acceptance:**
  - [x] 교정 버튼 → 결과 표시 → 수락/거절 기본 흐름이 유지된다
  - [x] 생성 엔진 교체가 apply UX 회귀를 만들지 않는다

### 5. [ ] 실행 모델 결정: 동기 fast path vs 비동기 job

- **Affected files/packages:**
  - Create or Edit: `src/features/proofread/services/proofread-service.ts`
  - Edit: `src/core/types/analysis-job.ts`
  - Edit: `docs/revis-backend-plan.md` (필요 시)
- **Scope:**
  - 문법 검사기 실제 성능 기준으로 실행 모델 결정
  - 선택지:
    - 동기 fast path + 즉시 결과 반환
    - `analysis_jobs` 유지 + 비동기 polling/realtime
  - 어떤 방식을 택하든 외부 계약과 traceability 기준 문서화
  - `analysis_jobs`를 줄이거나 제거하는 경우에도 월 사용량 제한, 동시 실행 제한, billing traceability 대체 수단을 함께 설계
- **Acceptance:**
  - proofread request path가 제품 acceptance와 맞는지 근거가 있다
  - “왜 동기/비동기인지”가 계획과 코드 모두에서 설명 가능하다

### 6. [ ] 테스트/벤치마크/운영 가드 추가

- **Affected files/packages:**
  - Create or restore from upstream contract: `src/features/proofread/services/proofread-service.test.ts`
  - Create or restore from upstream contract: `src/features/proofread/services/correction-applier.test.ts`
  - Create: `src/features/proofread/services/<grammar-checker>-adapter.test.ts`
- **Scope:**
  - 정상 케이스
  - 오프셋 불일치
  - 예외 문체 skip
  - 적용 순서
  - stale manuscript
  - latency smoke benchmark (대표 3개 본문 크기)
- **Acceptance:**
  - 에러 경로 포함 회귀 테스트가 존재한다
  - representative text 기준 latency/품질 기록이 남는다

## Acceptance Criteria (Overall)

- [x] proofread는 Phase 1 MVP launch criteria에서 제외된다
- [x] MVP 문서/로드맵/Linear 이슈가 de-scope 결정과 일치한다
- [ ] post-MVP 재개 조건(라이선스/공급자/우선순위)이 다시 충족되면 새 계획으로 재개한다

## Decision Log

| Date       | Decision | Rationale |
|------------|----------|-----------|
| 2026-03-07 | proofread를 Phase 1 MVP 범위에서 제외한다 | 상업 사용 가능한 공급자와 제품 acceptance를 동시에 만족시키는 경로가 확보되지 않았다 |
| 2026-03-06 | proofread MVP 생성 경로에서 LLM을 배제한다 | 속도, 비용, 재현성, 좌표 안정성이 우선이다 |
| 2026-03-06 | REV-43의 결과 계약/적용 경로는 재사용 후보로 본다 | 프론트엔드와 결과 저장 계약을 모두 버리기보다, 생성 엔진만 교체하는 편이 안전하다 |
| 2026-03-06 | 코덱스/모순/복선 방향 전환은 별도 이슈에서 관리한다 | REV-6 계획을 proofread 범위에 집중하기 위해서다 |

## Risks & Open Questions

- [ ] 한국어 문법 검사기 후보가 원하는 품질/속도/라이선스를 동시에 만족하지 못할 수 있다
- [ ] 검사기 원시 결과가 안정적인 문자 좌표를 제공하지 않으면 substring remapping 비용이 다시 커질 수 있다
- [ ] 기존 `analysis_jobs` 추적 구조를 줄일 경우, 월 사용량 제한/동시 실행 제한/traceability 회귀 위험이 생긴다
- [ ] 웹소설 문체 예외 규칙이 과하게 넓어지면 다시 false skip 문제가 생길 수 있다

## Rollback Plan

- proofread 기능을 MVP에 다시 넣지 않는다. 필요하면 post-MVP 전용 새 계획과 새 Linear 이슈로 재개한다.
- 문법 검사기 기반 구현이 기대 품질을 만족하지 못하면, proofread 생성 엔진만 feature-flag 또는 branch 수준에서 되돌린다.
- 단, LLM fallback을 즉시 넣지 않는다. 실패 시에는 후보 재평가 또는 범위 축소(예: 맞춤법/띄어쓰기만 제공)를 우선 검토한다.
- 결과 저장/적용 계약은 가능한 한 유지하여 UI rollback 범위를 최소화한다.
