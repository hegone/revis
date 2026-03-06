# CLAUDE.md — Claude Code Instructions for Revis

> Revis: 한국 웹소설 작가를 위한 설정 관리 & 집필 보조 SaaS
> Revision + Vision — 퇴고를 넘어, 창작의 비전을 지키다

---

## What is Revis?

Revis is a web SaaS that helps Korean web novel authors manage their worldbuilding
settings (codex), detect contradictions across hundreds of episodes, track
foreshadowing, and proofread Korean text. It is NOT an AI writing tool.

**Core loop:** AI proposes → author confirms → system records.
Never make the AI decide for the author. This is a "semi-automatic trust loop."

---

## Tech Stack

- **Framework:** Next.js 16 App Router, TypeScript strict mode
- **UI:** React + Tailwind CSS + shadcn/ui + Tiptap (ProseMirror)
- **Database:** Supabase PostgreSQL 15+ with RLS + pgvector
- **Auth:** Supabase Auth (Google, Kakao social login)
- **AI:** OpenAI API (GPT-5 Nano)
- **Deploy:** Vercel (serverless)
- **Packages:** pnpm with exact versions (no ^ or ~)
- **Tests:** Vitest + React Testing Library
- **Lint:** ESLint + Prettier

---

## Code Intelligence

Prefer LSP over Grep/Read for code navigation — it's faster, precise, and avoids reading entire files:
- `workspaceSymbol` to find where something is defined
- `findReferences` to see all usages across the codebase
- `goToDefinition` / `goToImplementation` to jump to source
- `hover` for type info without reading the file

Use Grep only when LSP isn't available or for text/pattern searches (comments, strings, config).

After writing or editing code, check LSP diagnostics and fix errors before proceeding.

---

## Essential Commands

```bash
pnpm dev              # Dev server at localhost:3000
pnpm build            # Production build
pnpm typecheck        # TypeScript strict check (tsgo native)
pnpm lint             # ESLint
pnpm lint:fix         # ESLint auto-fix
pnpm test             # Vitest
pnpm test:node        # Node-only Vitest project
pnpm test:jsdom       # jsdom Vitest project
pnpm test:changed     # Tests related to changed files
pnpm test:related     # Tests related to a given source file
pnpm test:watch       # Vitest watch mode
pnpm format           # Prettier
pnpm db:migrate       # Supabase migrations
pnpm db:generate      # Generate Supabase types
```

**Every change must pass:** `pnpm typecheck && pnpm lint && pnpm test`

---

## Skill Invocation (Required)

Invoke these skills proactively based on what you are changing (do this **before** implementing):

**Anti-slop skills (fire before and during edits):**

- `source-of-truth-finder` — before creating any new file, constant, type, or helper. Search for an existing owner of the concern first.
- `clone-brake` — when a proposed file/function overlaps structurally with existing code (same state shape, same actions, same constants). Extract shared logic instead of forking.
- `migration-guard` — before writing any Supabase migration. One logical schema change = one canonical migration. No retry churn.
- `react-safety-guard` — when writing React components with state. No setState during render, no render-phase side effects, no rationalizing comments.
- `boundary-guard` — when features need to communicate across boundaries. Use shared hooks/stores, not stringly-typed CustomEvents.
- `pre-commit-slop-gate` — before committing, creating a PR, or claiming work is complete. Checks for near-duplicates, dead files, duplicate constants, migration churn, and more.

**Performance guard skills (fire during implementation):**

- `nextjs-performance-guard` — App Router bundle size, client boundaries, rendering duplication, font loading, prefetch waste. Fires when touching `app/`, `'use client'`, layouts, pages, `generateMetadata`, dynamic imports, or fonts.
- `supabase-request-path-guard` — SSR auth and server round-trip optimization. Fires when creating Supabase server clients, calling `auth.getUser()`, or writing Server Actions / Route Handlers with multiple sequential queries.
- `postgres-query-index-guard` — query shapes, index coverage, search strategy, N+1, `select("*")`, pagination. Fires when writing or reviewing any Supabase query or SQL migration.
- `hot-path-write-guard` — autosave, debounced writes, search-as-you-type, concurrency. Fires when the code path can execute more than once per minute during normal use.

**Framework & infrastructure skills:**

- `next-best-practices` — edits under `app/`, `route.ts`, Server Actions, RSC boundaries, async `params/searchParams`, metadata, and edge entrypoints (`proxy.ts` in Next.js 16).
- `vercel-react-best-practices` — any React/Next changes that can impact waterfalls, bundle size, hydration, global event listeners, re-renders, or rendering performance.
- `supabase-postgres-best-practices` — use this whenever writing, reviewing, or optimizing Postgres queries, schema design, RLS policies, indexes, or connection management.

Security rules are covered in the **Security — Non-Negotiable** section below and `docs/SECURITY.md`.

If multiple apply, anti-slop skills fire first, then performance guards, then: `next-best-practices` → `vercel-react-best-practices` → `supabase-postgres-best-practices`.

---

## Context7 MCP (Required for Next.js 16 + Node.js 22)

For any Next.js 16 or Node.js 22 specific behavior (App Router/RSC boundaries, Route Handlers, Server Actions, caching, runtime APIs), use **Context7 MCP** to fetch the authoritative docs for the exact versions pinned in this repo.

- Prefer versioned official docs over memory or generic blog posts.
- If docs and existing repo patterns disagree, follow the repo and leave a short note explaining the discrepancy.

---

## Project Structure

```
app/                         # Next.js App Router (root level, NOT under src/)
├── (auth)/                  # Auth-required route group
│   ├── dashboard/           # Work health & stats
│   └── works/               # Work list, creation
├── (auth-editor)/           # Editor route group (separate layout)
│   └── editor/              # Tiptap editor
├── (marketing)/             # Landing, pricing, docs
├── api/                     # REST endpoints
├── auth/                    # Auth callback handler
└── layout.tsx
src/
├── features/                # Feature modules (domain-driven)
│   ├── auth/                # Authentication logic
│   ├── editor/              # Tiptap, autosave, versioning
│   └── works/               # Work management
├── core/                    # Shared infrastructure
│   ├── auth/                # requireAuth(), session mgmt
│   ├── config/              # Env vars, feature flags, plan limits
│   ├── db/                  # Supabase client, RLS helpers
│   ├── hooks/               # Shared React hooks
│   ├── types/               # Shared types, Zod schemas, enums
│   ├── ui/                  # Design system components
│   └── utils/               # Pure utilities (logger, formatting)
proxy.ts                     # Next.js 16 edge entrypoint
```

Each feature module follows this internal structure:

```
features/<domain>/
├── types.ts              # Feature-specific types
├── data/
│   └── <domain>-repository.ts    # Supabase queries
├── services/
│   └── <domain>-service.ts       # Business logic, AI pipelines
├── actions.ts            # Server Actions ('use server')
└── ui/
    ├── components/       # React components
    └── hooks/            # Feature-specific hooks
```

---

## Architecture — The One Rule That Matters Most

**Read `docs/ARCHITECTURE.md` before writing any code. It is the canonical source.**

### Layer Model

```
Types ← Data ← Services ← UI
                ↑
                Server Actions / API Routes
```

| Layer                 | May Import                  | Must NOT Import  |
| --------------------- | --------------------------- | ---------------- |
| Types                 | Zod, TS stdlib only         | Everything else  |
| Data                  | Types, core/db, core/config | Services, UI     |
| Services              | Data, Types, Core           | UI, API Routes   |
| UI (Server Component) | Services, Data, Types, Core | —                |
| UI (Client Component) | Types, core/hooks, core/ui  | data/, services/ |
| Server Actions        | Services, Types, Core       | UI components    |
| API Routes            | Services, Types, Core       | UI components    |

### The Critical Rule

```
❌ NEVER: Client Component importing from data/ or services/
✅ ALWAYS: Client Component → Server Action → Service → Data
```

Client Components call Server Actions (in `actions.ts`) or fetch from API Routes.
They never touch the database or AI pipelines directly.

### No Cross-Feature Imports

`features/editor/` never imports from `features/codex/` directly.
Shared code lives in `core/`. If two features need the same thing, promote it.

---

## Code Style Rules

### File Naming

- All files: **kebab-case** (`codex-repository.ts`, `suggestion-card.tsx`)
- React exports: **PascalCase** (`SuggestionCard`)
- Types/interfaces: **PascalCase** (`CodexEntry`)
- Constants: **SCREAMING_SNAKE_CASE** (`MAX_EPISODE_LENGTH`)
- Server Actions: **camelCase + Action** (`approveCodexSuggestionAction`)
- Zod schemas: **camelCase + Schema** (`createWorkSchema`)

### Test Naming

- Component and page tests: `*.test.tsx`
- Pure node-side tests: `*.test.ts`
- DOM-dependent `.ts` tests: `*.dom.test.ts`
- Prefer filename-driven Vitest environment routing over growing manual config lists

### Size Limits

- File: ≤ 1,200 lines
- Function: ≤ 100 lines
- Function parameters: ≤ 6
- Exported functions per file: ≤ 10

### Banned Names

Never use these as standalone identifiers:
`data`, `result`, `response`, `item`, `info`, `handler`, `manager`, `helper`, `utils` (except `core/utils/`), `misc`, `temp`, `stuff`

### Comments

- Comments explain **why**, never **what**
- No commented-out code blocks
- No unused imports

---

## Validation Pattern

**Zod at every boundary.** No exceptions.

```typescript
// ✅ Correct — Zod at API route boundary
const body = createWorkSchema.parse(await req.json());

// ❌ Wrong — Raw access without validation
const { title, genre } = await req.json();
```

Enums from the database must be parsed safely:

```typescript
// ✅ Correct
const status = episodeStatusSchema.parse(row.status);

// ❌ Wrong — unsafe cast
const status = row.status as EpisodeStatus;
```

---

## Error Handling

1. **Every `catch` must log or propagate.** Empty `catch {}` = instant rejection.
2. **Business logic errors** → typed results `{ success: true, data } | { success: false, error }`
3. **Infrastructure errors** (DB down, auth expired) → thrown exceptions
4. **API responses** → always `{ error: { code, message, details? } }` format
5. **Never log manuscript content.** Truncate to 50 chars max in any log.

```typescript
// ✅ Correct API error response
return Response.json(
  {
    error: {
      code: "PLAN_LIMIT_EXCEEDED",
      message: "무료 플랜의 설정 등록 한도(50개)에 도달했습니다.",
    },
  },
  { status: 403 },
);
```

---

## Database Patterns

### RLS (Row Level Security)

All tables have RLS policies. The ownership chain:

```
User → Works → Episodes, CodexEntries, Contradictions, Foreshadowing, AnalysisJobs
```

Always use the Supabase client with user context (not service role) for user-facing queries.

### Dual Content Storage

```sql
episodes.content_json  -- ProseMirror JSON (JSONB) for editor rendering
episodes.content_text  -- Plain text for AI analysis + search + char count
```

Both fields must be updated together on every save.

### Autosave

- 30-second debounce on client after last keystroke
- PATCH only — no version snapshot on autosave
- localStorage backup every 60 seconds for crash recovery

---

## AI Pipeline

All AI operations are **async jobs** (POST creates → poll for status). Key constraints:

- Max 2 concurrent jobs per user, 120s timeout, 2 retries
- **Every AI call must log:** job_id, type, input_length, model, token_usage, execution_time
- Daily user token limit + monthly plan limit + ₩50,000/day global cap

Full spec: `docs/revis-backend-plan.md`

---

## Design System Quick Reference

**Theme:** "작가의 서재" — Ink & Coral. Primary: `--ink` (#1E293B). Accent: `--coral` (#F0625E, max 3 per screen). Background: `--bg` (#FAFAF7).
**Never hardcode** hex colors or pixel values — use CSS custom property tokens.

Full token reference: `docs/DESIGN.md` and `docs/design/`

---

## Security — Non-Negotiable

| Rule               | Detail                                                              |
| ------------------ | ------------------------------------------------------------------- |
| No secrets in code | API keys, tokens, DB strings never committed                        |
| Client env vars    | Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| Manuscript data    | NEVER logged, NEVER sent to analytics                               |
| LLM scope          | Only the specific episode text, not bulk content                    |
| Auth               | Supabase Auth, JWT in httpOnly cookies                              |
| Authorization      | Two-level: app middleware + PostgreSQL RLS                          |
| Input validation   | Zod schemas at ALL API/action boundaries                            |
| Dependencies       | Exact versions only, `pnpm audit` in CI                             |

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

## Linear Workflow

- Issue IDs: `REV-XX`
- Plan files: `docs/plans/features/plan-rev-XX-<slug>.md`
- Each plan step = independently completable PR
- Update plan file BEFORE changing approach in code
- Log decisions in the plan's Decision Log

---

## Locale

- **Korean first.** All user-facing text is written in Korean.
- English support: Phase 2 (next-intl). Keep strings extractable.
- Code comments and docs: English preferred for cross-context readability.

---

## Before You Write Code — Checklist

1. **Read the relevant doc.** `ARCHITECTURE.md` for structure, `GOLDEN_PRINCIPLES.md` for quality, `SECURITY.md` for safety.
2. **Search before creating.** Check `core/utils/` and existing features for duplicates. Duplication is the #1 slop pattern.
3. **Follow the layer order.** Types → Data → Services → UI. Never skip.
4. **Validate at boundaries.** Zod schema for every API body, URL param, and form submission.
5. **Client Components are restricted.** They can only import types, core/hooks, core/ui, and Server Actions.
6. **Test error paths.** Happy-path-only test files are not acceptable.
7. **No console.log in production.** Use `core/utils/logger.ts`.
8. **No manuscript content in logs.** Ever. Truncate to 50 chars if needed for debugging.
9. **Run the full check.** `pnpm typecheck && pnpm lint && pnpm test`
10. **If multi-step, plan first.** Write or update `docs/plans/` before coding.

---

## Common Mistakes to Avoid

```typescript
// ❌ Importing data layer in a Client Component
"use client";
import { getEpisode } from "@/features/editor/data/episode-repository";

// ✅ Use a Server Action instead
("use client");
import { getEpisodeAction } from "@/features/editor/actions";
```

```typescript
// ❌ Cross-feature import
import { CodexPanel } from "@/features/codex/ui/components/CodexPanel";
// in features/editor/ui/components/EditorSidebar.tsx

// ✅ Import through app-level composition or shared core
```

```typescript
// ❌ Logging manuscript content
logger.info("Episode saved", { content: episode.contentText });

// ✅ Safe logging
logger.info("Episode saved", {
  episodeId: episode.id,
  charCount: episode.charCount,
  contentPreview: episode.contentText.slice(0, 50),
});
```

```typescript
// ❌ Unsafe enum cast
const status = row.status as EpisodeStatus;

// ✅ Safe enum parsing
const status = episodeStatusSchema.parse(row.status);
```

```typescript
// ❌ Silent error swallowing
try {
  await save();
} catch {}

// ✅ Always handle
try {
  await save();
} catch (error) {
  logger.error("Failed to save episode", { episodeId, error });
  throw error;
}
```

---

## Documentation Map

| Doc                          | What It Covers                                                 |
| ---------------------------- | -------------------------------------------------------------- |
| `docs/ARCHITECTURE.md`       | **★ Start here.** Layer model, import rules, feature structure |
| `docs/GOLDEN_PRINCIPLES.md`  | **★ Quality bible.** All coding invariants, severity levels    |
| `docs/DESIGN.md`             | Visual system, component hierarchy, editor layout              |
| `docs/design/`               | Full color/typography/spacing token reference                  |
| `docs/SECURITY.md`           | Secrets, data classification, LLM handling, auth               |
| `docs/RELIABILITY.md`        | Performance targets, autosave resilience, error budgets        |
| `docs/PRODUCT_SENSE.md`      | Product values, user persona, decision framework               |
| `docs/QUALITY_SCORE.md`      | Per-feature quality grades                                     |
| `docs/PLANS.md`              | How to write & manage execution plans                          |
| `docs/product_plan.md`       | Full product specification (features, roadmap, pricing)        |
| `docs/revis-backend-plan.md` | Backend: schema, API spec, pipelines, cost control             |
