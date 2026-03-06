# REV-43 교정 파이프라인 — LLM + 웹소설 예외 규칙 (Backend)

**Status:** Implemented
**Author:** Agent
**Created:** 2026-03-06
**Last Updated:** 2026-03-06
**Linear:** REV-43
**Parent:** REV-6
**Related Spec:** `docs/revis-backend-plan.md` (Section 10), `docs/ARCHITECTURE.md`, `docs/SECURITY.md`

## Goal

`proofread` 타입 analysis_job 파이프라인을 구현한다.

- LLM 기반 한국어 맞춤법/띄어쓰기/동음이의어 교정
- 웹소설 문체 예외 규칙 (의성어, 의태어, 말줄임, 의도적 비문, 감탄사 반복 자동 건너뜀)
- 교정 좌표 체계 (`paragraphIndex` + `startOffset` + `endOffset`)
- 결과 JSON 스키마 강제 (Structured Output)
- 15초 이내 완료, 의도적 표현 오탐률 < 5%

## Context

- DB 스키마: `analysis_jobs` 테이블은 REV-1 migration에서 생성 완료. `type = 'proofread'` 이미 CHECK 제약에 포함.
- 인증: `requireAuth()`, `requireAuthWithClient()` — REV-2에서 구현 완료.
- AI 인프라: `core/ai/embedding-client.ts`가 OpenAI API 패턴 레퍼런스. LLM chat completion 클라이언트는 신규 구현 필요.
- 에디터: `episodes.content_text` (plain text)를 교정 입력으로 사용. `episodes.content_json` (ProseMirror JSON)은 프론트엔드에서 좌표 매핑에 사용.
- 비용 통제: 사용자당 동시 2잡 제한. Free 플랜 월 교정 한도는 정책 확정 전까지 미정.

## Non-Goals

- 에디터 UI (인라인 하이라이트, 수락/거절) — REV-42
- 대사 스타일 체크 (캐릭터 말투 프로필 대조) — Phase 2
- 룰 기반 교정 엔진 (사전 매칭) — MVP에서는 LLM 단일 패스로 처리, Phase 2에서 레이어 분리
- 작가별 커스텀 예외 사전 — Phase 2

## Approach

백엔드 기획서 Section 10의 4-레이어 구조 중, MVP에서는 레이어 1(웹소설 문체 인식 전처리) + 레이어 3(LLM 문맥 교정)을 하나의 LLM 호출로 통합한다. 웹소설 예외 규칙은 시스템 프롬프트에 명시하여 LLM이 직접 skip 판단하도록 한다.

**레이어링:** `Types → Data → Services → Server Actions` 순서로 구현 (ARCHITECTURE.md 준수)

```
core/types/proofread.ts          — 교정 결과 타입, Zod 스키마
core/ai/llm-client.ts            — OpenAI Chat Completion 클라이언트 (공용)
features/proofread/types.ts      — feature-specific 타입
features/proofread/data/proofread-repository.ts   — analysis_jobs CRUD
features/proofread/services/proofread-service.ts  — 파이프라인 오케스트레이션
features/proofread/actions.ts    — Server Actions (교정 요청, 결과 조회)
```

## Steps

### 1. [x] **Core Types — 교정 결과 스키마 정의**

교정 결과의 타입과 Zod 스키마를 정의한다.

- Affected files:
  - `src/core/types/proofread.ts` (신규)
  - `src/core/types/analysis-job.ts` (신규)
- Schemas:
  ```typescript
  // Correction 단건
  correctionSchema = z.object({
    id: z.string(),
    type: z.enum(["spelling", "spacing", "homophone", "redundant", "style"]),
    severity: z.enum(["error", "suggestion", "style"]),
    location: z.object({
      paragraphIndex: z.number().int().nonnegative(),
      startOffset: z.number().int().nonnegative(),
      endOffset: z.number().int().nonnegative(),
    }),
    original: z.string(),
    suggestion: z.string(),
    reason: z.string(),
    canAutoFix: z.boolean(),
  });

  // Skipped item
  skippedItemSchema = z.object({
    text: z.string(),
    reason: z.enum([
      "intentional_exclamation",
      "onomatopoeia",
      "mimetic_word",
      "ellipsis_fragment",
      "intentional_short_sentence",
      "dialogue_style",
      "sound_effect",
    ]),
    paragraphIndex: z.number().int().nonnegative(),
  });

  // Full result
  proofreadResultSchema = z.object({
    corrections: z.array(correctionSchema),
    skipped: z.array(skippedItemSchema),
    stats: z.object({
      totalErrors: z.number().int().nonnegative(),
      totalSuggestions: z.number().int().nonnegative(),
      totalSkipped: z.number().int().nonnegative(),
    }),
  });

  // AnalysisJob shared types
  analysisJobStatusSchema = z.enum(["pending", "running", "completed", "failed", "cancelled"]);
  analysisTypeSchema = z.enum(["extract_settings", "full_contradiction_scan", "proofread", "inline_check", "batch_import_parse", "foreshadow_check"]);
  ```
- Acceptance: 타입 export, Zod 스키마 `.parse()` 테스트 통과

### 2. [x] **Core AI — LLM Chat Completion 클라이언트**

OpenAI Chat Completion API 래퍼를 구현한다. embedding-client.ts 패턴을 따르되, structured output (JSON mode)을 지원한다.

- Affected files:
  - `src/core/ai/llm-client.ts` (신규)
  - `src/core/ai/llm-client.test.ts` (신규)
- Key API:
  ```typescript
  interface LlmCompletionOptions {
    model: string;
    systemPrompt: string;
    userPrompt: string;
    responseFormat?: { type: "json_schema"; jsonSchema: Record<string, unknown> };
    maxTokens?: number;
    temperature?: number;
    timeoutMs?: number;
  }

  interface LlmCompletionResult {
    content: string;
    tokenUsage: { promptTokens: number; completionTokens: number; cachedTokens?: number };
    model: string;
    durationMs: number;
  }

  function completeLlm(options: LlmCompletionOptions): Promise<LlmCompletionResult>;
  ```
- Constraints:
  - 타임아웃 기본 30초 (교정은 15초 SLA이지만 네트워크 마진 포함)
  - Zod로 응답 파싱
  - 에러 시 구조화된 에러 코드 (`LLM_TIMEOUT`, `LLM_RATE_LIMIT`, `LLM_API_ERROR`, `LLM_RESPONSE_PARSE_FAILED`)
  - 원고 내용 로깅 금지 — 토큰 수와 duration만 기록
- Acceptance: 유닛 테스트 (mock fetch), 에러 케이스 커버

### 3. [x] **Data Layer — 교정 Repository**

`analysis_jobs` 테이블에 대한 CRUD 함수를 구현한다.

- Affected files:
  - `src/features/proofread/data/proofread-repository.ts` (신규)
  - `src/features/proofread/data/proofread-repository.test.ts` (신규)
- Functions:
  ```typescript
  // 잡 생성
  createProofreadJob(client, { workId, userId, episodeId, inputParams }): Promise<AnalysisJob>

  // 잡 상태 조회
  getProofreadJob(client, jobId): Promise<AnalysisJob | null>

  // 잡 상태 업데이트 (running, completed, failed)
  updateJobStatus(client, jobId, { status, result?, error?, tokenUsage?, model? }): Promise<void>

  // 동시 실행 잡 수 확인
  countRunningJobs(client, userId): Promise<number>

  // 월별 교정 사용 횟수 확인
  countMonthlyProofreadJobs(client, userId): Promise<number>
  ```
- Acceptance: Zod 파싱으로 DB row → 도메인 모델 변환, 테스트 통과

### 4. [x] **Service Layer — 교정 파이프라인 오케스트레이션**

교정의 핵심 비즈니스 로직을 구현한다.

- Affected files:
  - `src/features/proofread/services/proofread-service.ts` (신규)
  - `src/features/proofread/services/proofread-prompts.ts` (신규)
  - `src/features/proofread/services/proofread-service.test.ts` (신규)
- Pipeline flow:
  ```
  1. 플랜 한도 확인 (Free 월 교정 한도는 정책 확정 시 연결)
  2. 동시 실행 잡 수 확인 (max 2)
  3. content_text 로드 + 길이 검증 (max 50,000자)
  4. 30,000자 초과 시 경고 메타데이터 생성
  5. 텍스트 → 문단 분리 + 인덱싱 + 청크 분할
  6. analysis_jobs INSERT (status: pending, inputParams에 contentLength/chunkCount/warningCodes 기록)
  7. analysis_jobs UPDATE (status: running)
  8. 청크별 LLM 호출 (시스템 프롬프트 + 전역 문단 인덱스가 포함된 텍스트)
  9. 청크별 결과 JSON 파싱 + proofreadResultSchema 검증 + 원문 좌표 검증
  10. 청크 결과 병합 + token usage 집계
  11. analysis_jobs UPDATE (status: completed, result: {...})
  ```
- 시스템 프롬프트 (`proofread-prompts.ts`):
  - 역할: 한국어 맞춤법 교정 전문가
  - 교정 범위: 맞춤법, 띄어쓰기, 동음이의어 (로서/로써, 되다/돼다 등)
  - 웹소설 문체 예외 규칙:
    - 감탄사/의성어 반복 (으아아아아, 쿠쾅쾅) → skip
    - 말줄임 (...로 끝나는 문장) → skip
    - 의도적 짧은 문장 (10자 이하 연속 3개) → skip
    - 대사 내 비문 (따옴표 내부) → severity를 style로 낮춤
    - 효과음 표현 → skip
  - 출력: JSON 스키마 강제 (proofreadResult 형태)
  - 문단 인덱스 + 문자 오프셋 좌표 포함 필수
- Error handling:
  - LLM 실패 → retry_count 증가, max 2회 재시도
  - 파싱 실패 → `ANALYSIS_FAILED` 에러로 기록
- Acceptance: 유닛 테스트 (LLM mock), 웹소설 예외 케이스 테스트, 에러 경로 테스트

### 5. [x] **Server Actions — 교정 요청/결과 조회 API**

클라이언트-서버 경계를 구현한다.

- Affected files:
  - `src/features/proofread/actions.ts` (신규)
- Actions:
  ```typescript
  // 교정 요청 (잡 생성 + 파이프라인 실행)
  requestProofreadAction({ workId, episodeId }): Promise<ActionResult<{ jobId: string; warnings: ProofreadRequestWarning[]; chunkCount: number }>>

  // 교정 결과 조회 (폴링용)
  getProofreadJobAction({ jobId }): Promise<ActionResult<ProofreadJobResult>>

  // 개별 교정 수락 (원고에 반영)
  applyCorrectionAction({ workId, episodeId, jobId, correctionId, suggestion }): Promise<ActionResult<void>>

  // 전체 교정 일괄 수락
  applyAllCorrectionsAction({ workId, episodeId, jobId }): Promise<ActionResult<void>>
  ```
- Validation: 모든 입력 Zod safeParse
- Auth: `requireAuth()` + work 소유권 확인
- Acceptance: 인증 실패, 소유권 없음, 플랜 한도 초과 에러 케이스 테스트

### 6. [x] **Integration — 교정 수락 → 원고 반영 로직**

수락된 교정을 `episodes.content_text`와 `episodes.content_json`에 반영하는 로직을 구현한다.

- Affected files:
  - `src/features/proofread/services/correction-applier.ts` (신규)
  - `src/features/proofread/services/correction-applier.test.ts` (신규)
- Logic:
  ```
  1. content_text에서 correction.location 기반으로 원본 텍스트 검증
  2. original → suggestion 문자열 치환
  3. content_json (ProseMirror JSON)에서 대응 노드 찾아 동일하게 치환
  4. char_count 재계산
  5. episodes 테이블 UPDATE (content_text, content_json, char_count, version++)
  ```
- Edge cases:
  - 이미 수정된 텍스트와 correction 위치 불일치 → 에러 반환 (stale correction)
  - 여러 교정 일괄 적용 시 오프셋 shift 계산
- Acceptance: 단건 적용, 일괄 적용, stale correction 거부 테스트

## Acceptance Criteria (Overall)

- [x] `pnpm typecheck` 통과
- [x] `pnpm lint` 통과
- [x] `pnpm test` 통과
- [x] 교정 요청 → 잡 생성 → LLM 호출 → 결과 저장 E2E 흐름 동작
- [x] 웹소설 문체 예외 (의성어, 말줄임, 효과음) → skipped 처리
- [x] Free 플랜 월 교정 한도 설정 지점을 `PLAN_LIMITS`로 분리하고, 현재는 미정 상태로 유지
- [x] 동시 실행 잡 2개 제한 적용
- [x] 회차 본문 50,000자 상한 적용
- [x] 30,000자 초과 요청 시 경고 메타데이터 반환
- [x] 30,000자 초과 회차를 문단 단위 초기 청킹 전략으로 분산 처리
- [x] 교정 수락 → 원고 content_text + content_json 즉시 반영

## Implementation Notes

- MVP 범위에서는 별도 worker 큐 대신 `requestProofreadAction()` 요청 안에서 교정 파이프라인을 inline 실행한다.
- 개별 교정 수락은 특정 proofread 결과를 식별하기 위해 `jobId`를 함께 받는다.
- `content_json` 반영은 현재 에디터의 문단 순서가 `content_text.split("\n")`와 정렬된다는 전제를 사용한다.
- 무료 플랜 월 교정 한도는 숫자가 확정되기 전까지 `PLAN_LIMITS.free.maxProofreadJobsPerMonth = null`로 두고 서버 강제를 비활성화한다.
- 30,000자 초과 경고는 현재 `requestProofreadAction()` 응답 메타데이터(`warnings`, `chunkCount`)로 먼저 전달하고, 실제 배너/토스트 노출은 REV-42 프론트엔드에서 소비한다.
- 50,000자 이내 본문은 문단 기준으로 최대 25,000자 청크로 분할해 여러 LLM 호출로 처리하고, 결과와 token usage는 서버에서 다시 합친다.
- [x] 원고 내용은 LLM 요청 payload로만 전달되고, 애플리케이션 로그에는 `jobId`, 분석 타입, 토큰 수, duration 같은 메타데이터만 남긴다.

## Decision Log

| Date       | Decision                                         | Rationale                                                    |
|------------|--------------------------------------------------|--------------------------------------------------------------|
| 2026-03-06 | MVP에서 룰 기반 + LLM 분리 대신 LLM 단일 패스    | 15초 SLA 내 처리 가능, 룰 엔진 구축 비용 대비 LLM이 더 정확 |
| 2026-03-06 | 교정 결과를 analysis_jobs.result JSONB에 저장      | 별도 테이블 불필요, 잡당 1회성 결과                           |
| 2026-03-06 | Structured Output으로 JSON 스키마 강제             | 좌표 정확도 보장, 파싱 실패 최소화                            |
| 2026-03-06 | content_json 치환은 correction-applier에서 처리    | ProseMirror 노드 구조 파싱이 필요하므로 별도 모듈 분리        |
| 2026-03-06 | 30,000자 초과 회차는 문단 단위 초기 청킹 전략을 사용 | 50,000자 상한 안에서 토큰 폭주를 줄이고 좌표 체계를 유지     |

## Risks & Open Questions

- [x] LLM이 문단 인덱스 + 문자 오프셋을 정확히 산출하는지 검증 필요 → 서버에서 원문 substring 대조로 실패 처리
- [x] 50,000자 회차의 경우 토큰 한도 초과 가능 → 25,000자 문단 단위 초기 청킹으로 1차 대응
- [ ] ProseMirror JSON 내 텍스트 치환 시 마크(bold, italic) 경계 처리 → edge case 테스트 필수
- [ ] 무료 플랜 월 한도는 현재 미정이라 서버 강제가 꺼져 있음. 숫자를 다시 강제할 때는 DB 원자성까지 함께 확정 필요 → follow-up `REV-95`
- [x] 동시에 여러 교정을 수락할 때 오프셋 drift 문제 → 역순 적용으로 처리

## Rollback Plan

- `analysis_jobs`는 기존 테이블이므로 스키마 변경 없음 → 코드만 제거하면 롤백 가능
- `features/proofread/` 디렉토리 전체 삭제 + `core/types/proofread.ts`, `core/ai/llm-client.ts` 제거
- `llm-client.ts`는 다른 파이프라인에서도 사용할 공용 모듈이므로, 롤백 시에도 유지 고려
