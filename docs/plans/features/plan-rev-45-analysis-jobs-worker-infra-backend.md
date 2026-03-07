# REV-45 분석 잡 워커 인프라 (DB-큐 패턴) Backend

**Status:** Implemented
**Author:** Agent
**Created:** 2026-03-07
**Last Updated:** 2026-03-07
**Linear:** REV-45
**Parent:** REV-7
**Assigned Agent:** Codex CLI
**Depends on:** REV-2 auth/session foundations, REV-1 schema baseline
**Related Spec:** `docs/revis-backend-plan.md`, `docs/ARCHITECTURE.md`, `docs/GOLDEN_PRINCIPLES.md`, `docs/RELIABILITY.md`, `docs/SECURITY.md`

## Goal

`analysis_jobs`를 실제로 운영 가능한 비동기 job infra로 만든다. 완료 기준은 다음과 같다.

- 분석 요청이 `pending` job으로 생성되고 사용자별 동시 실행 상한이 강제된다.
- worker가 `SELECT ... FOR UPDATE SKIP LOCKED` 기반으로 job을 안전하게 pickup/lease/complete/fail/retry 한다.
- 이후 `extract_settings`, contradiction, import 같은 AI/async 기능이 동일 패턴을 재사용할 수 있다.

## Context

- `analysis_jobs` 테이블/RLS/index는 이미 `REV-1` migration에 존재한다.
- 현재 repo에는 analysis job 전용 타입/서비스/worker entrypoint가 없다.
- `docs/revis-backend-plan.md`와 `docs/RELIABILITY.md`는 이미 다음 운영 원칙을 정의한다:
  - status: `pending → running → completed | failed | cancelled`
  - 사용자당 동시 실행 2개
  - timeout 120초
  - transient error 2회 retry
  - worker pickup은 `SKIP LOCKED`
- 따라서 REV-45의 핵심은 새 스키마를 크게 늘리는 것이 아니라, existing table을 실제 runtime contract로 고정하는 것이다.

## Non-Goals

- `extract_settings` 자체 구현
- 결과 소비 UI 또는 polling UI
- Realtime subscription 기본 도입
- BullMQ/Redis/SQS 같은 별도 큐 인프라 도입

## Approach

- **Layer ownership:**
  - `src/core/types/analysis-job.ts`에 shared job type/Zod schema를 둔다.
  - `src/features/analysis/data/analysis-jobs-repository.ts`에서 DB read/write/reservation을 소유한다.
  - `src/features/analysis/services/analysis-job-service.ts`에서 enqueue/lease/heartbeat/complete/fail policy를 소유한다.
  - analysis job의 외부 boundary는 Route Handler로만 고정한다. create/status는 public API route, worker 실행은 internal route가 소유한다.
- **Atomic reservation:** 동시성/timeout/retry 정책은 DB 함수 또는 row-lock update 한 곳에서 강제한다. 앱 코드 여러 곳에서 pending job을 직접 고르지 않는다.
- **Extensible dispatch:** worker는 `job.type`별 handler registry를 통해 실행하고, REV-45에서는 공통 dispatch shell만 만든다.
- **Observability:** manuscript/codex content는 로그에 남기지 않고, `jobId`, `type`, `attempt`, `durationMs`, `tokenUsage`만 구조화 로그로 남긴다.

## Steps

### 1. [x] 공통 analysis job 타입과 경계 스키마 정의

- **Affected files/packages:**
  - Create: `src/core/types/analysis-job.ts`
  - Edit: `src/core/types/supabase.generated.ts` (`pnpm db:generate` 필요 시 재생성)
- **Scope:**
  - `AnalysisJobType`, `AnalysisJobStatus`, `AnalysisJobPayload`, `AnalysisJobResultSummary`
  - DB row parse schema + enqueue/request schema + worker completion schema
  - transient/permanent failure 분류 enum
- **Acceptance:**
  - `analysis_jobs` row를 unsafe cast 없이 parse할 수 있다
  - enqueue/worker input 경계가 Zod로 고정된다
  - Completed: 2026-03-07

### 2. [x] repository + reservation RPC/SQL contract 잠금

- **Affected files/packages:**
  - Create: `src/features/analysis/data/analysis-jobs-repository.ts`
  - Create: `supabase/migrations/<timestamp>_rev45_analysis_jobs_worker_contract.sql`
- **Scope:**
  - job 생성
  - active count 조회/guard
  - worker pickup reservation
  - heartbeat or lease extension
  - completion/failure/retry update
  - 필요 시 `locked_at`, `started_at`, `finished_at`, `last_error_code`, `last_error_message` 등 운영 필드 보강
- **Acceptance:**
  - one logical migration only
  - concurrent workers가 같은 job을 동시에 집지 못한다
  - retry/timeout 판단에 필요한 필드가 명확하다
  - Completed: 2026-03-07

### 3. [x] analysis job service + dispatch shell 구현

- **Affected files/packages:**
  - Create: `src/features/analysis/services/analysis-job-service.ts`
  - Create: `src/features/analysis/services/analysis-job-errors.ts`
  - Create: `src/features/analysis/services/analysis-job-dispatch.ts`
- **Scope:**
  - `enqueueAnalysisJobForUser`
  - `reservePendingJobs`
  - `markJobRunning/Completed/Failed`
  - retryability 판단
  - job timeout enforcement
  - handler registry interface (`type -> runner`)
- **Acceptance:**
  - 사용자 active job 2개 상한이 서비스 경로에서 명시되고 DB 경합에도 깨지지 않는다
  - timeout/retry 정책이 문서와 일치한다
  - Completed: 2026-03-07

### 4. [x] boundary 구현: job create + worker trigger

- **Affected files/packages:**
  - Create: `app/api/analysis/route.ts`
  - Create: `app/api/analysis/[jobId]/route.ts`
  - Create: `app/api/internal/analysis/worker/route.ts`
- **Scope:**
  - client-facing create endpoint: input parse, auth, plan limit, enqueue
  - client-facing status endpoint: `GET /api/analysis/:jobId` → ownership check + current status/result summary 반환
  - internal worker endpoint: auth or secret guard, batch reservation, per-job dispatch
  - standard error shape 적용
- **Acceptance:**
  - create 요청은 `jobId`와 초기 status만 반환한다
  - status 조회 요청은 polling UI가 소비할 최소 상태/요약 데이터를 반환한다
  - worker entrypoint는 batch size와 execution guard를 가진다
  - Completed: 2026-03-07

### 5. [x] 테스트 + 운영 가드 + verification

- **Affected files/packages:**
  - Create: `src/features/analysis/data/analysis-jobs-repository.test.ts`
  - Create: `src/features/analysis/services/analysis-job-service.test.ts`
  - Create: `tests/app/api/analysis/route.test.ts`
  - Create: `tests/app/api/analysis/[jobId]/route.test.ts`
- **Scope:**
  - concurrency reservation
  - retryable vs permanent error classification
  - per-user active limit
  - timeout failover
  - status read ownership + redacted summary shape
  - log redaction assertions
- **Acceptance:**
  - `pnpm typecheck`
  - `pnpm lint`
  - `pnpm test`
  - Completed: 2026-03-07

## Acceptance Criteria (Overall)

- [x] `analysis_jobs` enqueue/pickup/complete/fail/retry contract가 코드와 migration으로 고정된다.
- [x] `POST /api/analysis` + `GET /api/analysis/:jobId` polling contract가 고정된다.
- [x] worker pickup은 `SKIP LOCKED` 또는 동등한 row-lock 보호를 사용한다.
- [x] 사용자당 동시 실행 2개 제한이 보장된다.
- [x] timeout/retry 정책이 `docs/RELIABILITY.md`와 일치한다.
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`가 통과한다.

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-07 | `analysis_jobs` existing table을 확장해 사용한다 | 이미 schema/RLS/index가 존재하므로 별도 큐 테이블로 분기할 필요가 없다 |
| 2026-03-07 | pickup/reservation은 DB locking contract 한 곳에서 강제한다 | 앱 레벨 분산 판단은 race를 만들기 쉽다 |
| 2026-03-07 | worker dispatch는 handler registry로 연다 | REV-46 이후 contradiction/import 등 다른 job type을 같은 shell에 붙일 수 있어야 한다 |
| 2026-03-07 | worker reservation/finalize RPC는 `service_role` 전용으로 잠근다 | shared secret만으로는 Supabase RPC 직접 호출을 막을 수 없으므로, DB 실행 권한도 함께 좁혀야 한다 |
| 2026-03-07 | public enqueue는 등록된 handler가 없는 type을 즉시 거절한다 | REV-45만 적용된 시점에 enqueue 후 deterministic fail을 만들지 않기 위해서다 |

## Risks & Open Questions

- [ ] serverless runtime에서 long-running worker batch가 timeout에 걸릴 수 있다.
- [x] internal worker route는 shared secret + Supabase `service_role` client로 잠근다.
- [ ] `analysis_jobs` existing columns만으로 충분하지 않으면 migration에서 운영 필드가 늘어날 수 있다.

## Rollback Plan

- migration 추가 시 역마이그레이션으로 reservation helper/function/index를 제거한다.
- worker trigger route를 비활성화하고 enqueue path를 막으면 시스템을 안전하게 read-only 상태로 되돌릴 수 있다.
