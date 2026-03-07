# AGENTS.md — Codex CLI Instructions for Revis

> Revis: 한국 웹소설 작가를 위한 설정 관리 & 집필 보조 SaaS
> Revision + Vision — 퇴고를 넘어, 창작의 비전을 지키다

---

## Project Identity

Revis is a **web-based SaaS for Korean web novel writers**. It helps authors
manage their worldbuilding settings (codex), detect contradictions across
hundreds of episodes, track foreshadowing, and proofread Korean text — all
powered by AI that suggests but never decides.

**Core principle:** AI proposes, the author confirms, the system records.
This is a **semi-automatic trust loop**, not an AI writing tool.

---

## Tech Stack

| Layer         | Technology                         |
| ------------- | ---------------------------------- |
| Framework     | Next.js 16 (App Router)            |
| Language      | TypeScript (strict mode)           |
| UI            | React, Tailwind CSS, shadcn/ui     |
| Editor        | Tiptap (ProseMirror)               |
| Database      | Supabase (PostgreSQL 15+ with RLS) |
| Vector Search | Supabase pgvector                  |
| Auth          | Supabase Auth (Google, Kakao)      |
| AI/LLM        | OpenAI API (GPT-5 Nano)            |
| Deployment    | Vercel (serverless)                |
| Package Mgr   | pnpm (exact versions only)         |
| Testing       | Vitest + React Testing Library     |
| Linting       | ESLint + Prettier                  |

---

## Commands

```bash
pnpm install          # Install dependencies
pnpm dev              # Start dev server (localhost:3000)
pnpm build            # Production build
pnpm test             # Run Vitest test suite
pnpm test:node        # Run node-only Vitest project
pnpm test:jsdom       # Run jsdom/browser-like Vitest project
pnpm test:changed     # Run tests related to changed files
pnpm test:related     # Run tests related to a given source file
pnpm test:watch       # Run tests in watch mode
pnpm lint             # ESLint check
pnpm lint:fix         # ESLint auto-fix
pnpm typecheck        # TypeScript strict mode check
pnpm format           # Prettier format
pnpm db:migrate       # Run Supabase migrations
pnpm db:generate      # Generate Supabase types
```

**Acceptance before any PR:**

1. `pnpm typecheck` — zero errors
2. `pnpm lint` — zero violations
3. `pnpm test` — all pass
4. No GOLDEN_PRINCIPLES.md violations

**Validation output discipline:**

- Keep the required validation commands unchanged: `pnpm typecheck`, `pnpm lint`, `pnpm test`.
- Prefer exit codes plus concise summaries over reading full success logs on every run; store verbose output to a log file when helpful.
- On success, inspect only the final summary / last few lines needed to confirm the command completed cleanly.
- On failure, surface the smallest useful slice first (for example `tail`, `rg -n "error|failed|warning"`, or the failing test summary), then expand to the full log only if needed for diagnosis.
- Do not rely on brittle success-word greps alone; different tools phrase success differently, but exit codes remain authoritative.

---

## Anti-Bloat Rules

- **Only validate at system boundaries** (API routes, Server Actions, form submissions). Do NOT add redundant Zod parsing or null checks inside service/data layers for values already validated upstream.
- **No try/catch around code that cannot throw.** Supabase queries can fail; pure transforms cannot. Know the difference.
- **No null/undefined guards on non-nullable types.** Trust the type system. If the type says it exists, don't check again.
- **No exhaustive error messages for impossible states.** A `default: throw` in a switch is fine; a 5-line error message for a case that can never happen is not.
- **No comments on obvious code.** `// Get the user` above `getUser()` is noise. Only comment non-obvious *why*.
- **Prefer editing existing files over creating new ones.** Search for the right file first. New files need justification.
- **Always run `pnpm typecheck && pnpm lint && pnpm test` after changes.** Do not claim work is done without running validation.

---

## Skill Invocation (Required)

When a task touches the areas below, explicitly invoke the corresponding skill(s) **before** implementing changes:

**Anti-slop skills (fire before and during edits):**

- `$source-of-truth-finder` — before creating any new file, constant, type, or helper. Search for an existing owner of the concern first; prefer extending over creating a parallel implementation.
- `$clone-brake` — when a proposed file/function overlaps structurally with existing code (same state shape, same actions, same constants). Extract shared logic instead of forking and tweaking.
- `$migration-guard` — before writing any Supabase migration. One logical schema change = one canonical migration file. No retry churn (v2, v3, final-final).
- `$react-safety-guard` — when writing React components with state. No setState during render, no render-phase side effects, no comments rationalizing lifecycle violations.
- `$boundary-guard` — when features need to communicate across boundaries. Use shared hooks/stores/typed controllers, not stringly-typed window.CustomEvent names.
- `$pre-commit-slop-gate` — before committing, creating a PR, or claiming work is complete. Checks for near-duplicates, dead files, duplicate constants, migration churn, and more.

**Performance guard skills (fire during implementation):**

- `$nextjs-performance-guard` — App Router bundle size, client boundaries, rendering duplication, font loading, prefetch waste. Fires when touching `app/`, `'use client'`, layouts, pages, `generateMetadata`, dynamic imports, or fonts.
- `$supabase-request-path-guard` — SSR auth and server round-trip optimization. Fires when creating Supabase server clients, calling `auth.getUser()`, or writing Server Actions / Route Handlers with multiple sequential queries.
- `$postgres-query-index-guard` — query shapes, index coverage, search strategy, N+1, `select("*")`, pagination. Fires when writing or reviewing any Supabase query or SQL migration.
- `$hot-path-write-guard` — autosave, debounced writes, search-as-you-type, concurrency. Fires when the code path can execute more than once per minute during normal use.

**Framework & infrastructure skills:**

- `$next-best-practices` — anything under `app/` or `src/app/`, Route Handlers (`route.ts`), Server Actions, RSC boundaries (`'use client'` / `'use server'`), async `params/searchParams`, and edge entrypoints (`proxy.ts` in Next.js 16).
- `$vercel-react-best-practices` — React/Next UI changes that can impact waterfalls, bundle size, client data fetching, global event listeners, re-renders, hydration, or perceived performance.
- `$security-best-practices` — auth/session/cookies, redirects/origin handling, security headers/CSP, user-generated content rendering, uploads, secrets/env vars, and any request-facing endpoint.
- `$supabase-postgres-best-practices` — use this whenever writing, reviewing, or optimizing Postgres queries, schema design, RLS policies, indexes, or connection/pooling configuration.

If multiple apply, anti-slop skills fire first, then performance guards, then: `$security-best-practices` → `$next-best-practices` → `$vercel-react-best-practices` → `$supabase-postgres-best-practices`.

---

## Context7 MCP (Required for Next.js 16 + Node.js 22)

For Next.js 16 / Node.js 22 specific behavior, use **Context7 MCP** for authoritative docs. If docs and repo patterns conflict, follow the repo.

---

## Directory Structure

```
app/                            # Next.js App Router (root level, NOT under src/)
├── (auth)/                     # Auth-required routes
│   ├── works/
│   ├── dashboard/
│   └── settings/
├── (auth-editor)/              # Editor route group (separate layout)
│   └── editor/
├── (marketing)/                # Public pages
├── api/                        # REST API Routes
├── auth/                       # Auth callback handler
└── layout.tsx
src/
├── features/                   # Domain-driven feature modules
│   ├── editor/
│   ├── codex/
│   ├── contradiction/
│   ├── foreshadowing/
│   ├── proofread/
│   ├── dashboard/
│   ├── import-export/
│   └── settings/
├── core/                       # Shared infrastructure
│   ├── types/                  # Shared types, Zod schemas
│   ├── db/                     # Supabase client, RLS helpers
│   ├── auth/                   # Auth utilities
│   ├── ai/                     # LLM client, prompt templates
│   ├── ui/                     # Design system components
│   ├── hooks/                  # Shared React hooks
│   ├── utils/                  # Pure utility functions
│   └── config/                 # Env vars, feature flags, plan limits
├── proxy.ts
docs/
├── ARCHITECTURE.md             # ★ Layer rules & boundaries (canonical)
├── GOLDEN_PRINCIPLES.md        # ★ Quality invariants & slop detection
├── DESIGN.md                   # Visual design system
├── design/                     # Full color/typography/spacing tokens
├── SECURITY.md                 # Data handling & build safety
├── RELIABILITY.md              # Performance budgets & resilience
├── PRODUCT_SENSE.md            # Product values & decision framework
├── QUALITY_SCORE.md            # Per-domain quality grades
└── PLANS.md                    # Execution plan format
```

---

## Architecture Rules (MUST READ)

Full specification: `docs/ARCHITECTURE.md` — that file wins on conflicts.

### Four-Layer Model

Every feature follows: **Types → Data → Services → UI**

| Layer    | Contains                                    | May Import          |
| -------- | ------------------------------------------- | ------------------- |
| Types    | Interfaces, Zod schemas, enums, constants   | Zod, TS stdlib only |
| Data     | Supabase queries, repository functions      | Types, core/db      |
| Services | Business logic, AI pipelines, orchestration | Data, Types, Core   |
| UI       | React components (Server & Client)          | See rules below     |

### Client-Server Boundary (Critical)

```
✅ Client Component → Server Action → Service → Data → DB
✅ Client Component → fetch('/api/...') → API Route → Service → Data → DB
❌ Client Component → import from data/ (FORBIDDEN)
❌ Client Component → import from services/ (FORBIDDEN)
```

- **Client Components** (`'use client'`): May only import types, core/hooks, core/ui, and Server Actions
- **Server Components** (default): May import any server-side layer
- **Server Actions** (`'use server'`): Must live in `features/<domain>/actions.ts`

### Feature Structure

```
features/<domain>/
├── types.ts              # Feature-specific types
├── data/
│   └── <domain>-repository.ts
├── services/
│   └── <domain>-service.ts
├── actions.ts            # Server Actions (boundary)
└── ui/
    ├── components/
    └── hooks/
```

### No Cross-Feature Imports

Features never import from each other directly. Shared concerns live in `core/`.

---

## Golden Rules (Non-Negotiable)

These are extracted from `docs/GOLDEN_PRINCIPLES.md`. Read the full document.

### Blocking (fix before merge)

1. **Layer boundaries** — Client Components never import data/ or services/
2. **No silent catch** — Every catch block must log or propagate
3. **No secrets in code** — Never commit API keys, tokens, connection strings
4. **No sensitive data in logs** — Manuscript content is NEVER logged. Truncate to 50 chars max
5. **No client-side secrets** — `NEXT_PUBLIC_` vars never contain API keys or DB credentials

### High (fix within 24 hours)

6. **Zod at boundaries** — All external data (API bodies, URL params, form data) parsed with Zod
7. **Safe enum parsing** — Never `as SomeEnum`. Use Zod or `safeParseEnum` utility
8. **Structured logging** — No bare `console.log`. Use `core/utils/logger.ts`
9. **Exact versions** — No `^` or `~` in package.json
10. **Use existing utilities** — Search core/utils before writing helpers. Duplication is the #1 slop pattern
11. **API error format** — `{ error: { code, message, details? } }` always
12. **Analysis job traceability** — Every AI call logs job_id, type, tokens, time

### Medium (tracked in tech-debt)

13. **File size ≤ 1,200 lines**, function size ≤ 100 lines, params ≤ 6
14. **Server Components by default** — `'use client'` only when event handlers/hooks are needed
15. **No hardcoded colors/dimensions** — Use CSS variables or Tailwind tokens
16. **Tests include error paths** — No happy-path-only test files
17. **Fakes over mocks** — `jest.mock()` / `vi.mock()` is a last resort

---

## Naming Conventions

| What             | Convention                  | Example                        |
| ---------------- | --------------------------- | ------------------------------ |
| Files            | kebab-case                  | `codex-repository.ts`          |
| React components | PascalCase (export)         | `SuggestionCard`               |
| Types/interfaces | PascalCase                  | `CodexEntry`, `AnalysisJob`    |
| Constants        | SCREAMING_SNAKE_CASE        | `MAX_EPISODE_LENGTH`           |
| Zod schemas      | camelCase + `Schema` suffix | `createWorkSchema`             |
| Server Actions   | camelCase + `Action` suffix | `approveCodexSuggestionAction` |
| Repository funcs | verb + noun                 | `getEpisodesByWork()`          |
| Service funcs    | verb + noun                 | `extractSettings()`            |

**Banned standalone names:** `data`, `result`, `response`, `item`, `info`,
`handler`, `manager`, `helper`, `misc`, `temp`, `stuff`

### Test File Naming

- React/component tests stay on `*.test.tsx`
- Pure node/service/repository/route tests use `*.test.ts`
- DOM-dependent non-component `.ts` tests must use `*.dom.test.ts`
- Keep Vitest project routing automatic: do not add per-file jsdom allowlists in config when a filename suffix can express the intent

---

## Key Domain Types

```typescript
type Plan = "free" | "pro" | "master";
type WorkStatus = "active" | "completed" | "hiatus" | "archived";
type EpisodeStatus = "draft" | "reviewing" | "proofread" | "ready" | "published";
type CodexCategory = "character" | "place" | "item" | "skill" | "organization" | "event" | "faction" | "race" | "rule" | "timeline" | "quest" | "title";
type Severity = "high" | "medium" | "low";
type JobStatus = "pending" | "running" | "completed" | "failed" | "cancelled";
type AnalysisType = "extract_settings" | "full_contradiction_scan" | "proofread" | "inline_check";
```

---

## Database Patterns

All tables have RLS. Ownership: `User → Works → (Episodes, CodexEntries, Contradictions, Foreshadowing, AnalysisJobs)`.

Episodes store content twice: `content_json` (JSONB for editor) and `content_text` (TEXT for AI/search). Both updated together on every save.

Autosave: 30s debounce, PATCH only (no version snapshot), localStorage backup every 60s.

---

## AI Pipeline Pattern

All AI ops are async jobs: `POST` creates (pending) → worker runs → client polls `GET`.
Max 2 concurrent/user, 120s timeout, 2 retries. Token usage tracked per job.
See `docs/revis-backend-plan.md` for full spec.

---

## Design System

**Theme:** "작가의 서재" — Ink & Coral. Primary: `--ink` (#1E293B). Accent: `--coral` (#F0625E, max 3/screen). Bg: `--bg` (#FAFAF7). Never hardcode hex — use CSS variables.
See `docs/DESIGN.md` and `docs/design/` for full tokens.

---

## Security Essentials

- Manuscripts are highly sensitive — NEVER logged, NEVER bulk-sent to LLM
- Auth: Supabase Auth + JWT in httpOnly cookies. Authorization: middleware + RLS (two-level)
- Input: Zod at all boundaries. Deps: exact versions, `pnpm audit` in CI
- See `docs/SECURITY.md` for full policy

---

## Linear Integration

Issue IDs: `REV-XX`. Plans: `docs/plans/features/plan-rev-XX-<name>.md`.
Each plan step = one PR. Update plan before code if approach changes.

---

## Locale

Korean first. All user-facing strings in Korean. English Phase 2 (next-intl). Keep strings extractable.

---

## Pre-Flight Checklist (Before Every Change)

1. Read the relevant section of `docs/ARCHITECTURE.md`
2. Read the relevant section of `docs/GOLDEN_PRINCIPLES.md`
3. Search `core/utils/` and existing features for similar code
4. Confirm which layer your change affects and follow import rules
5. Write types first, then data, then services, then UI
6. Add Zod validation at every boundary
7. Test error paths, not just happy paths
8. Check: no hardcoded colors, no bare console.log, no secrets
9. Run `pnpm typecheck && pnpm lint && pnpm test`
10. If the change is multi-step, write or update the plan file first

---

## Reference Docs

| Document                     | Purpose                                     |
| ---------------------------- | ------------------------------------------- |
| `docs/ARCHITECTURE.md`       | Module boundaries & layer rules (canonical) |
| `docs/GOLDEN_PRINCIPLES.md`  | Quality invariants & slop detection         |
| `docs/DESIGN.md`             | Visual design system                        |
| `docs/design/`               | Full color/typography/spacing token reference|
| `docs/SECURITY.md`           | Data handling & build safety                |
| `docs/RELIABILITY.md`        | Performance budgets & resilience            |
| `docs/PRODUCT_SENSE.md`      | Product values & decision framework         |
| `docs/QUALITY_SCORE.md`      | Per-domain quality grades                   |
| `docs/PLANS.md`              | Execution plan format                       |
| `docs/product_plan.md`       | Full product specification                  |
| `docs/revis-backend-plan.md` | Backend architecture & API spec             |
