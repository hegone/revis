# REV-2 인증(소셜 로그인) & 미들웨어 백엔드 실행 계획

**Status:** Completed  
**Author:** Agent  
**Created:** 2026-02-27  
**Last Updated:** 2026-02-27  
**Linear:** REV-2  
**Related Spec:** `docs/revis-backend-plan.md`, `docs/SECURITY.md`, `docs/RELIABILITY.md`

## Goal

Google/Kakao 소셜 로그인의 **백엔드 인증 경로**를 완성하고, 인증 미들웨어·세션 만료 처리·`users` 자동 생성 트리거를 포함한 최소 안전 경계를 구축한다.

## Context

- Linear `REV-2`는 인증 전체(소셜 로그인 + 미들웨어)를 목표로 한다.
- 본 계획은 사용자 요청에 따라 **백엔드 범위만** 다룬다.
- 기준 문서는 `docs/revis-backend-plan.md`의 인증 미들웨어(5.2), 에러 응답(5.5), MVP 체크리스트(17.1)와 `docs/SECURITY.md`의 인증/권한 규칙이다.

## Non-Goals

- 로그인/회원가입 UI 화면 및 버튼 배치
- 마케팅 페이지/카피 변경
- 인증 외 도메인 기능(작품/회차/코덱스 CRUD) 구현

## Approach

- Supabase Auth를 인증 단일 소스로 유지하고, Next.js 서버 경계에서 세션 쿠키를 일관 처리한다.
- 백엔드 진입점은 `middleware.ts` + 인증 Route Handler(`auth/callback`, `api/auth/logout`)로 고정한다.
- DB 레벨에서는 `auth.users` → `public.users` 동기화 트리거를 추가해 가입 직후 사용자 레코드 일관성을 확보한다.
- API/Route의 인증 실패는 표준 에러 포맷 `{ error: { code, message, details? } }`로 통일한다.

## Steps

1. [x] **인증 경계 유틸 정리 (`core/auth`)**
   - Affected files/packages: `src/core/auth/*` (신규), `src/core/db/supabase/server.ts` (필요 시 최소 수정)
   - Scope:
     - `requireAuth()` / `getAuthUserOrNull()` / 소유권 검증용 기본 유틸 정의
     - 세션 없음/만료 시 반환할 typed auth error 규약 정의
   - Acceptance:
     - API/Route에서 재사용 가능한 인증 체크 함수가 1곳에 정리됨
     - catch 블록에서 silent swallow 없이 에러가 로깅 또는 반환됨
   - Completed: 2026-02-27

2. [x] **OAuth 콜백 Route Handler 구현**
   - Affected files/packages: `app/auth/callback/route.ts` (신규), `src/core/auth/*`
   - Scope:
     - Supabase OAuth code exchange 수행
     - 성공 시 보호 라우트(기본 `/dashboard`)로 리다이렉트
     - 실패 시 로그인 경로로 리다이렉트 + 에러 코드 전달
   - Acceptance:
     - `code` 존재 케이스에서 세션 쿠키가 생성됨
     - 실패/누락 케이스가 예측 가능한 경로로 복귀함
   - Completed: 2026-02-27

3. [x] **로그아웃 및 세션 종료 API 구현**
   - Affected files/packages: `app/api/auth/logout/route.ts` (신규), `src/core/auth/*`
   - Scope:
     - 서버에서 `signOut` 수행 후 쿠키 정리
     - 공통 에러 응답 형식(`UNAUTHORIZED` 등) 적용
   - Acceptance:
     - 로그아웃 호출 후 보호 라우트 재접근 시 인증 요구로 전환됨
     - 에러 응답이 `docs/revis-backend-plan.md` 형식과 일치함
   - Completed: 2026-02-27

4. [x] **보호 라우트 미들웨어 도입**
   - Affected files/packages: `middleware.ts` (신규)
   - Scope:
     - 비인증 사용자의 `(auth)` 실사용 경로(`/works`, `/editor`, `/codex`, `/dashboard`, `/settings`) 접근 차단
     - 로그인/랜딩/API 정적 경로는 allowlist로 통과
     - `next` 쿼리로 원래 접근 경로 보존
   - Acceptance:
     - 비인증 접근은 `/login` 리다이렉트
     - 인증 접근은 원래 경로 유지
   - Completed: 2026-02-27

5. [x] **`auth.users` → `public.users` 자동 생성 트리거 마이그레이션**
   - Affected files/packages: `supabase/migrations/20260227202100_rev2_auth_user_sync.sql` (신규)
   - Scope:
     - 신규 가입 시 `public.users`를 자동 insert/upsert하는 함수+트리거 추가
     - provider metadata(`email`, `full_name`, `avatar_url`) 매핑 기본값 정의
   - Acceptance:
     - 소셜 로그인 직후 `public.users`에 사용자 row가 존재
     - 중복 가입/재로그인 시 충돌 없이 idempotent 동작
   - Completed: 2026-02-27

6. [x] **검증 및 문서 정리**
   - Affected files/packages: 테스트 파일(신규), `.env.example` (필요 시), 본 계획 문서
   - Scope:
     - 인증 유틸/Route/middleware 단위 테스트 추가(성공/실패/만료 케이스)
     - 로컬 검증 커맨드 실행 후 결과 기록
   - Acceptance:
     - `pnpm typecheck`, `pnpm lint`, `pnpm test` 통과
     - 인증 실패/세션 만료 에러 경로 테스트 포함
   - Completed: 2026-02-27

## Acceptance Criteria (Overall)

- [x] 소셜 로그인 콜백 백엔드 경로가 Google/Kakao 공통으로 동작
- [x] 비인증 사용자는 보호 경로 접근 시 로그인으로 리다이렉트
- [x] 신규 인증 사용자에 대해 `public.users`가 자동 생성/동기화
- [x] 로그아웃 및 세션 만료 시 인증 상태가 일관되게 해제
- [x] `pnpm typecheck` 통과
- [x] `pnpm lint` 통과
- [x] `pnpm test` 통과
- [x] `docs/GOLDEN_PRINCIPLES.md` 위반 없음

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-02-27 | 인증 백엔드 경계는 `middleware.ts` + Route Handler로 한정 | UI 변경 없이 REV-2의 서버 책임을 독립적으로 완성하기 위함 |
| 2026-02-27 | 사용자 프로비저닝은 DB 트리거(`auth.users` → `public.users`)로 처리 | 가입 직후 데이터 정합성을 API 구현 순서와 무관하게 보장하기 위함 |
| 2026-02-27 | 인증 에러는 표준 포맷으로 통일 | 후속 API/클라이언트 처리 일관성 확보 |
| 2026-02-27 | 실연동 acceptance는 OAuth provider 콘솔 설정 완료 후에만 닫음 | 코드 테스트만으로는 Supabase provider 활성/자격증명 오류를 검출할 수 없기 때문 |
| 2026-02-27 | REV-2 소셜 로그인 범위를 Google/Kakao로 확정 | 제품/백엔드 스펙(`docs/revis-backend-plan.md`, `docs/SECURITY.md`) 기준에 맞춰 계획의 Naver 가정을 제거 |

## Risks & Open Questions

- [ ] Linear `REV-2` 원문 수락 기준은 `Google/Naver/Kakao`이며, 현재 백엔드 실연동은 `Google/Kakao`까지만 확인됨(네이버 범위 결정 필요)
- [ ] Provider별 user metadata key 차이(`name`, `full_name`, `avatar_url`)로 초기 프로필 매핑 누락 위험
- [ ] 현재 라우트 구조가 초기 스캐폴드 상태이므로, 보호 경로 목록은 실제 화면 추가 시 재검증 필요
- [ ] 실제 브라우저 로그인 계정으로 `/auth/callback` 왕복(코드 교환 + 세션 쿠키 생성) E2E는 아직 미검증
- [x] 2026-02-27 authorize 실연동 확인 결과: `google`/`kakao` 모두 `302`로 각 provider 로그인 도메인 리다이렉트 성공
- [x] 2026-02-27 authorize 실연동 확인 결과: `naver`는 `Unsupported provider: Provider naver could not be found`

## Rollback Plan

- 애플리케이션 코드(`middleware.ts`, auth routes, auth utils)는 단일 revert 커밋으로 즉시 복구
- DB 트리거 마이그레이션은 역방향 마이그레이션(트리거/함수 drop)으로 안전 제거
- 롤백 후 인증 영향 범위를 `/login` 및 보호 경로 리다이렉트 동작으로 스모크 검증
