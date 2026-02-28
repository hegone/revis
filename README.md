# Revis

한국 웹소설 작가를 위한 설정 관리 및 집필 보조 SaaS입니다.

## 기술 베이스라인 (REV-1)

- Next.js 14 (App Router)
- TypeScript strict mode
- pnpm exact versions
- Supabase (PostgreSQL + RLS + pgvector)
- Tailwind CSS + shadcn/ui baseline
- Vitest + React Testing Library
- GitHub Actions CI (`typecheck`, `lint`, `test`)

## 시작하기

1. 의존성 설치

```bash
pnpm install
```

2. 환경 변수 파일 생성

```bash
cp .env.example .env.local
```

3. 로컬 개발 서버 실행

```bash
pnpm dev
```

4. 품질 게이트 검증

```bash
pnpm typecheck
pnpm lint
pnpm test
```

## Supabase 마이그레이션

초기 스키마/정책 파일:

- `supabase/migrations/20260227191500_rev1_initial_schema.sql`

명령:

```bash
pnpm db:migrate
```

> 로컬 Supabase CLI 설정이 되어 있어야 합니다.

## 배포

- Vercel 설정: `vercel.json`
- CI 워크플로우: `.github/workflows/ci.yml`

Vercel 프로젝트에는 최소 아래 변수를 등록하세요.

- `NEXT_PUBLIC_APP_URL` (예: `https://revis.example.com`)
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
