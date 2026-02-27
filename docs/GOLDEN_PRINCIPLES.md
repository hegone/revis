# Golden Principles — Slop Detection & Quality Invariants

> These principles define what "correct" means beyond passing tests.
> They are enforced both preventively (read before coding) and
> detectively (scanned on a recurring cadence by cleanup agents).
>
> Each principle is written to be **mechanically checkable**.
> If a principle can't be checked mechanically, it gets a lint rule.
> If it can't get a lint rule, it gets an agent review instruction.

---

## How to Use This Document

**Before writing code:** Read the relevant section for your task layer.
**During self-review:** Check your diff against every applicable principle.
**During garbage collection:** The slop-detection task (see bottom of this doc)
uses these principles as its scanning checklist.

---

## 1. Architecture Violations

> **Canonical source:** `ARCHITECTURE.md`. If this section ever conflicts, ARCHITECTURE.md wins.

### 1.1 Dependency Direction
- **Rule:** Import direction follows strict layer boundaries (see ARCHITECTURE.md):
  - **UI (Client Components)** may import: core/types, core/hooks, core/ui, Server Actions
  - **UI (Server Components)** may import: Services, Data, Types, Core
  - **Services** may import: Data, Types, Core
  - **Data** may import: Types, core/db, core/config
  - **Types** may import: Zod, TypeScript stdlib only
- **Detection:** Static import analysis per layer:
  - Any `data/` or `services/` import in a `'use client'` file → violation
  - Any `ui/` import in a `services/` or `data/` file → violation
  - Any `features/` cross-import between feature domains → violation
- **Enforcement:** 🛠 Planned (ESLint import boundaries plugin).
- **Severity:** Blocking. Fix immediately.

### 1.2 Client-Server Boundary
- **Rule:** Client Components access server-side logic only through Server Actions
  (`'use server'` functions in `actions.ts`) or API Routes (`app/api/`).
  Client Components must never import from `data/` or `services/` directly.
- **Detection:** Grep for `data/` or `services/` imports in files containing `'use client'`.
- **Enforcement:** 🛠 Planned (ESLint custom rule).
- **Severity:** Blocking.

### 1.3 Cross-Domain Coupling
- **Rule:** Feature domains must not import directly from each other's internal packages.
  Cross-domain communication goes through shared types in `core/types/` or shared
  services triggered by Server Actions.
- **Detection:** Import analysis across feature directory boundaries.
- **Severity:** High.

### 1.4 God Files
- **Rule:** No single file exceeds 1,200 lines. No component handles more than one
  page's worth of logic. No service function exceeds 100 lines without clear
  decomposition into helpers.
- **Detection:** Line count per file. Count of exported functions per file (threshold: 10).
  Count of parameters per function (threshold: 6).
- **Severity:** High.

---

## 2. Boundary Validation

### 2.1 Parse, Don't Probe
- **Rule:** All external data (API request bodies, URL params, form data,
  Supabase query results) must be validated/parsed at the boundary layer using
  Zod schemas. Never access raw untyped shapes deeper in the stack.
- **Detection:** Search for untyped `req.body` access, `params.get()` without Zod
  parsing, raw `any` types flowing past the API/Action boundary.
- **Severity:** High.

### 2.2 Discriminated Union Exhaustiveness
- **Rule:** `switch` / `if-else` expressions on discriminated union types must
  handle all cases explicitly. Use `never` type assertion for exhaustiveness checks.
  No `default` catch-all branches on union types.
- **Detection:** Grep for `default:` in switch blocks operating on discriminated unions.
- **Severity:** Medium.

### 2.3 Null Safety at Boundaries
- **Rule:** Nullable types from Supabase queries or API responses are narrowed to
  non-null at the boundary via explicit checks or Zod `.nullable()` schemas.
  Do not pass `T | null` types through to UI layers unless null is a
  legitimate domain concept (e.g., "no avatar set").
- **Detection:** Trace nullable DB response fields through to component props.
  Flag non-null assertions (`!`) — should be near-zero; use explicit checks.
- **Severity:** Medium.

### 2.4 Safe Enum Parsing
- **Rule:** String values from DB representing enums must be parsed with a safe
  validation function, never cast directly. Use Zod enums or a project-wide
  `safeParseEnum` utility that returns a fallback for unknown values.
- **Detection:** Grep for `as CodexCategory` or similar type assertions on DB strings.
- **Severity:** High. (Prevents runtime errors after code updates change enum values.)

---

## 3. Duplication & Reinvention

### 3.1 Use Existing Utilities
- **Rule:** Before writing any helper or utility function, search `core/utils/`
  and existing feature packages. Duplicating existing functionality
  is the single most common form of slop.
- **Detection:** Fuzzy similarity scan of new utility functions against existing ones.
- **Severity:** High. This is the #1 slop pattern.

### 3.2 Prefer Shared Packages
- **Rule:** If a utility is used by more than one feature, it belongs in `core/`.
  Feature-local utilities that get copied into a second feature must be promoted.
- **Detection:** Find identical or near-identical functions across feature directories.
- **Severity:** Medium.

### 3.3 Don't Reimplement the Standard Library
- **Rule:** TypeScript stdlib, lodash-es (if installed), and existing core utilities
  cover most collection operations, string manipulation, and async patterns.
  Don't hand-roll what already exists.
- **Detection:** Flag custom implementations of common patterns: retry logic,
  custom debounce/throttle, date formatting (use date-fns or Intl).
- **Severity:** Medium.

---

## 4. Error Handling

### 4.1 No Silent Swallowing
- **Rule:** Every `catch` block must either (a) log with structured logging including
  context, (b) map to a typed error and propagate, or (c) both. Empty `catch {}` is
  never acceptable.
- **Detection:** AST/grep for `catch` blocks with empty bodies or only a comment.
- **Severity:** Blocking.

### 4.2 No Broad Catch Outside Boundaries
- **Rule:** `catch (e: unknown)` at a call site should narrow the error type immediately.
  Broad catches belong only in top-level error boundaries (API Route catch-all,
  `error.tsx` components, Server Action wrappers).
- **Detection:** Grep for `catch (e)` that accesses `e` as `any` without narrowing.
- **Severity:** High.

### 4.3 Typed Errors Over Thrown Exceptions for Domain Logic
- **Rule:** Business logic failures (validation errors, not-found, plan limit exceeded)
  use typed result objects (`{ success: true, data } | { success: false, error }`),
  not thrown exceptions. Exceptions are for truly exceptional conditions
  (DB connection failure, auth token expired).
- **Detection:** Search for `throw` statements inside `services/` packages that
  throw business-logic errors instead of returning typed results.
- **Severity:** Medium.

### 4.4 API Error Response Format
- **Rule:** All API Routes and Server Actions return errors in the standard format
  defined in the backend plan: `{ error: { code, message, details? } }`.
  Never return raw error strings or unstructured objects.
- **Detection:** Search for `return Response.json({ message: ... })` without error code.
- **Severity:** High.

---

## 5. Async & Data Fetching

### 5.1 No Blocking Operations in Server Components
- **Rule:** Server Components may use `async/await` for data fetching, but must not
  perform blocking I/O that cascades (fetching A, then B depending on A, then C
  depending on B) when parallel fetching is possible. Use `Promise.all()` for
  independent fetches.
- **Detection:** Flag sequential `await` calls in Server Components that could be parallel.
- **Severity:** Medium.

### 5.2 Proper Error Boundaries
- **Rule:** Every route segment with data fetching has an `error.tsx` boundary.
  Loading states use `loading.tsx` or `<Suspense>` with meaningful skeletons.
  No unhandled promise rejections reaching the client.
- **Detection:** Check for `error.tsx` in route segments that fetch data.
- **Severity:** High.

### 5.3 Optimistic Updates
- **Rule:** Mutations triggered from Client Components (check-in, codex approval,
  contradiction dismissal) should use optimistic updates via `useOptimistic` or
  `useSWR`'s mutate. The UI must never freeze while waiting for a server response.
- **Detection:** Flag Server Action calls without loading/pending state handling.
- **Severity:** Medium.

### 5.4 Autosave Debouncing
- **Rule:** The editor autosave MUST debounce with a 30-second window after last input.
  No save-on-every-keystroke. No save without content change detection.
- **Detection:** Review autosave hook implementation.
- **Severity:** High. (Cost and performance critical.)

---

## 6. UI & React

### 6.1 No Logic in Components
- **Rule:** React components are rendering functions. Business logic, data
  transformation, formatting belong in services or hooks. Components receive
  prepared state and emit events.
- **Detection:** Flag DB queries or service calls inside component render bodies.
- **Severity:** High.

### 6.2 Server Components by Default
- **Rule:** Components are Server Components unless they require interactivity
  (event handlers, hooks, browser APIs). Add `'use client'` only when necessary.
  Client Component boundaries should be as low in the tree as possible.
- **Detection:** Flag `'use client'` on page-level components that could be split.
- **Severity:** Medium.

### 6.3 Proper Loading & Error States
- **Rule:** Every page and async component has loading and error states.
  No blank screens, no infinite spinners, no cryptic error messages.
  Use skeleton UIs that match the final layout.
- **Detection:** Check for Suspense boundaries and error.tsx files.
- **Severity:** Medium.

### 6.4 Accessibility Baseline
- **Rule:** All interactive elements have accessible labels (`aria-label`, `aria-labelledby`).
  Touch/click targets meet 44×44px minimum. Focus styles are visible.
  Color is never the sole differentiator (see DESIGN_PRINCIPLE.md §9).
- **Detection:** axe-core or eslint-plugin-jsx-a11y violations.
- **Severity:** Medium.

### 6.5 No Hardcoded Strings in UI
- **Rule:** All user-visible strings go through a constants file or i18n key.
  No Korean string literals directly in component JSX except for prototyping.
  Prepare for future i18n extraction.
- **Detection:** Grep for quoted Korean string literals inside TSX return blocks.
- **Severity:** Low (tracked for Phase 2 i18n migration).

### 6.6 No Hardcoded Colors or Dimensions
- **Rule:** All colors use CSS variables (`var(--ink)`, `var(--coral)`) or
  Tailwind tokens. All spacing uses the design system scale.
  Never `#1E293B` or `padding: 16px` in component code.
- **Detection:** Grep for hex color literals and hardcoded pixel values in TSX files.
- **Severity:** Medium.

---

## 7. Naming & Readability

### 7.1 No Meaningless Names
- **Rule:** Banned standalone names: `data`, `result`, `response`, `item`, `info`,
  `handler`, `manager`, `helper`, `utils`, `misc`, `temp`, `stuff`.
  Exception: `utils` is allowed as a directory name in `core/utils/` only.
- **Detection:** Regex match on file/function/variable names.
- **Severity:** Medium.

### 7.2 Comments Explain Why, Not What
- **Rule:** Comments that restate the code are slop. Comments must explain *why*
  a non-obvious decision was made.
- **Severity:** Low (agent review).

### 7.3 Dead Code
- **Rule:** No commented-out code blocks. No unused imports. No unreachable branches.
- **Detection:** ESLint no-unused-vars + grep for `// ` followed by code patterns.
- **Severity:** Medium.

### 7.4 File Naming Convention
- **Rule:** All files use kebab-case (`codex-repository.ts`, `suggestion-card.tsx`).
  React components use PascalCase exports but kebab-case file names.
  Types/interfaces use PascalCase. Constants use SCREAMING_SNAKE_CASE.
- **Detection:** File name regex check.
- **Severity:** Low.

---

## 8. Testing

### 8.1 Test Behavior, Not Implementation
- **Rule:** Tests assert on outputs and observable side effects given inputs.
  Tests that assert on mock call counts are brittle slop.
- **Detection:** Flag `expect(mock).toHaveBeenCalledTimes(N)` patterns.
- **Severity:** Medium (agent review).

### 8.2 Fakes Over Mocks
- **Rule:** Use hand-written fakes for repository and service functions.
  `jest.mock()` / `vi.mock()` is a last resort.
- **Severity:** Medium.

### 8.3 No Artificial Delays in Tests
- **Rule:** Never use `setTimeout` or `sleep()` for timing in tests.
  Use `waitFor`, `findBy*` queries, or `vi.useFakeTimers()`.
- **Detection:** Grep for `setTimeout` and `sleep` in test files.
- **Severity:** High.

### 8.4 Edge and Error Case Coverage
- **Rule:** Every test file must include at least one error/failure path test
  and one edge case test. Happy-path-only test files are slop.
- **Severity:** Medium.

---

## 9. Dependencies & Build

### 9.1 No Heavyweight Dependencies for Small Tasks
- **Rule:** Don't add a library for something the stdlib or an existing core package
  already handles. Every new dependency in `package.json` must have a comment
  in the PR description justifying it.
- **Severity:** Medium.

### 9.2 Exact Versions
- **Rule:** All dependency versions in `package.json` are exact (no `^` or `~`).
  Use `pnpm` lockfile for reproducible builds.
- **Detection:** Grep for `^` or `~` prefixes in `package.json` dependency versions.
- **Severity:** High.

### 9.3 No Client-Side Secrets
- **Rule:** Environment variables prefixed with `NEXT_PUBLIC_` must never contain
  secrets (API keys, DB connection strings, auth tokens). Server-only env vars
  must not be prefixed with `NEXT_PUBLIC_`.
- **Detection:** Grep for secret-like env var names with `NEXT_PUBLIC_` prefix.
- **Severity:** Blocking.

---

## 10. Observability & Logging

### 10.1 Structured Logging Only
- **Rule:** Use the project's structured logger (`core/utils/logger.ts`). Never use
  bare `console.log` in production code. `console.log` is allowed only in development
  and must be removed before merge.
- **Detection:** Grep for `console.log`, `console.warn`, `console.error` in non-test source files.
- **Severity:** High.

### 10.2 No Sensitive Data in Logs
- **Rule:** Never log original manuscript text, user emails, auth tokens, or API keys.
  Redact before logging. Episode content must be truncated to first 50 chars in logs.
- **Detection:** Grep for field names like `contentText`, `email`, `token`, `apiKey` in log statements.
- **Severity:** Blocking.

### 10.3 Analysis Job Traceability
- **Rule:** Every AI pipeline execution logs `job_id`, `type`, `input_length`,
  `model`, `token_usage`, `execution_time`, and `error` (if any).
  This is non-negotiable for cost monitoring.
- **Detection:** Review analysis pipeline functions for logging completeness.
- **Severity:** High.

---

## Severity Levels

| Level    | Meaning                                                     |
|----------|-------------------------------------------------------------|
| Blocking | Must be fixed before merge. CI fails (once enforced).       |
| High     | Must be fixed within 24 hours. Cleanup PR opened immediately.|
| Medium   | Tracked in `docs/plans/tech-debt-tracker.md`. Fixed in next GC sweep. |
| Low      | Noted in review. Fixed opportunistically.                   |

---

## Enforcement Status

> **Convention:** ✅ = enforced in CI today, 🛠 = planned.
> Agents must treat 🛠 rules as mandatory even before CI enforces them.
> When a rule moves to ✅, update this table in the same PR.

| Principle | Rule                                    | Status     | Mechanism                        |
|-----------|-----------------------------------------|------------|----------------------------------|
| 1.1       | Dependency direction                    | 🛠 Planned | ESLint import boundaries         |
| 1.2       | Client-server boundary                  | 🛠 Planned | ESLint custom rule               |
| 1.3       | No cross-domain coupling                | 🛠 Planned | ESLint import boundaries         |
| 1.4       | File size / god files                   | 🛠 Planned | ESLint max-lines                 |
| 2.1       | Parse, don't probe (Zod)                | 🛠 Planned | Agent review                     |
| 2.2       | Union exhaustiveness                    | 🛠 Planned | TypeScript strict + agent review |
| 2.3       | Null safety at boundaries               | 🛠 Planned | TypeScript strict mode           |
| 2.4       | Safe enum parsing                       | 🛠 Planned | Agent review                     |
| 3.1       | Use existing utilities                  | 🛠 Planned | Agent review + similarity scan   |
| 4.1       | No silent catch swallowing              | 🛠 Planned | ESLint no-empty                  |
| 4.2       | No broad catch outside boundaries       | 🛠 Planned | Agent review                     |
| 4.4       | Consistent API error format             | 🛠 Planned | Agent review                     |
| 5.2       | Error boundaries on data routes         | 🛠 Planned | Agent review                     |
| 5.4       | Autosave debounce                       | 🛠 Planned | Integration test                 |
| 6.2       | Server Components by default            | 🛠 Planned | Agent review                     |
| 6.6       | No hardcoded colors/dimensions          | 🛠 Planned | ESLint custom rule               |
| 7.1       | Banned names                            | 🛠 Planned | ESLint custom rule               |
| 7.3       | Dead code                               | 🛠 Planned | ESLint no-unused-vars            |
| 8.3       | No artificial delays in tests           | 🛠 Planned | ESLint custom rule               |
| 9.2       | Exact versions                          | 🛠 Planned | pnpm strict mode                 |
| 9.3       | No client-side secrets                  | 🛠 Planned | ESLint custom rule               |
| 10.1      | Structured logging only                 | 🛠 Planned | ESLint no-console                |
| 10.2      | No sensitive data in logs               | 🛠 Planned | Agent review                     |

---

## Slop Detection Task — Recurring Prompt Template

Use the following prompt to run the garbage-collection sweep. Schedule on a
regular cadence (recommended: weekly during active development).

See: `docs/plans/maintenance/slop-detection-prompt.md`
