# REV-1 인프라 셋업 & 스키마 마이그레이션 실행 계획

**Status:** Complete
**Author:** Agent
**Created:** 2026-02-27
**Last Updated:** 2026-02-27
**Linear:** REV-1
**Related Spec:** `docs/revis-backend-plan.md`

## Goal

Revis 레포를 REV-1 명세와 일치시키고, Supabase 초기 스키마/pgvector/RLS 정책, CI 검증 파이프라인, 배포 연동 파일까지 갖춘 재현 가능한 기반 상태로 만든다.

## Context

현재 레포는 Next.js 기본 스캐폴드 상태로 생성되어 있으며 REV-1 명세(Next.js 14, pnpm exact versions, 전체 초기 스키마와 RLS, CI 검증, Vercel 연동 기준)와 차이가 있다.

## Non-Goals

- 개별 도메인 기능 구현 (에디터, 코덱스, 교정 등)
- 실제 운영 시크릿 값 커밋
- 프로덕션 데이터 마이그레이션/백필

## Approach

- 명세 정합성 우선으로 베이스라인을 정렬한다.
- DB는 Supabase 마이그레이션 파일 기준으로 초기 스키마를 선언하고 RLS 정책까지 동일 파일에 포함한다.
- CI는 최소 게이트(`pnpm typecheck`, `pnpm lint`, `pnpm test`)를 강제한다.
- 환경 설정은 템플릿 중심으로 구성해 로컬/CI/Vercel에서 동일한 변수 키를 사용할 수 있게 한다.

## Steps

1. [x] **프로젝트 베이스라인 정렬**
   - Affected: `package.json`, lockfile, TS/ESLint/Prettier/Vitest 설정 파일
   - Acceptance: Next.js 14 + pnpm exact versions + 필수 스크립트 구성
   - Completed: 2026-02-27

2. [x] **Supabase 스키마 마이그레이션 추가**
   - Affected: `supabase/migrations/*`
   - Acceptance: REV-1 요구 테이블 + pgvector + 기본 인덱스 선언
   - Completed: 2026-02-27

3. [x] **RLS 정책 적용**
   - Affected: `supabase/migrations/*`
   - Acceptance: 모든 도메인 테이블에서 소유권 체인 기반 정책 활성화
   - Completed: 2026-02-27

4. [x] **UI/테스트 기본 인프라 정리**
   - Affected: Tailwind/shadcn, Vitest, app skeleton
   - Acceptance: lint/typecheck/test가 실행 가능한 최소 구조 확보
   - Completed: 2026-02-27

5. [x] **CI 및 배포 연동 파일 구성**
   - Affected: `.github/workflows/ci.yml`, `vercel.json`, `.env.example`, README
   - Acceptance: GitHub Actions에서 게이트 명령 실행 가능
   - Completed: 2026-02-27

6. [x] **검증 및 문서화**
   - Affected: plan file, README, Linear comment
   - Acceptance: 로컬 검증 명령 결과 기록 및 리스크 명시
   - Completed: 2026-02-27

## Acceptance Criteria (Overall)

- [x] 모든 단계 완료
- [x] `pnpm typecheck` 통과
- [x] `pnpm lint` 통과
- [x] `pnpm test` 통과
- [x] REV-1 요구 테이블/pgvector/RLS 정의 반영
- [x] Vercel/CI 연동에 필요한 설정 파일 반영

## Decision Log

| Date       | Decision | Rationale |
|------------|----------|-----------|
| 2026-02-27 | Next.js 14 + pnpm exact versions로 재정렬 | REV-1 명세와 이후 티켓 정합성 유지 |
| 2026-02-27 | 스키마/정책을 Supabase SQL migration으로 단일 관리 | 재현성과 리뷰 가시성 확보 |

## Risks & Open Questions

- [ ] Supabase Auth의 `auth.users` FK는 실제 프로젝트 설정에 따라 제약이 달라질 수 있어 로컬 적용 결과를 우선 기준으로 유지
- [ ] shadcn/ui는 기본 설치 구성만 포함하고 컴포넌트 추가는 후속 티켓에서 진행

## Rollback Plan

- 애플리케이션 설정 변경은 git revert로 즉시 복구
- DB는 신규 초기 마이그레이션 기준이므로 브랜치 DB 재생성으로 복구
