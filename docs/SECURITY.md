# Security — Data Handling & Build Safety

> Security invariants enforced across the codebase. Violations are Blocking severity.
>
> Revis is a **cloud-based SaaS handling sensitive creative content** (manuscripts).
> Security concerns focus on data protection, API security, LLM data handling,
> authentication, and build safety.

## Secrets Management

- **No secrets in code. Ever.** No API keys, tokens, DB connection strings committed
  to the repository.
- Server-side secrets: injected via Vercel environment variables.
  - `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`, `DATABASE_URL`
- Public env vars (`NEXT_PUBLIC_*`): safe to expose (no secrets).
  - `NEXT_PUBLIC_APP_URL`
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `.env.local` is `.gitignored`. `.env.example` is committed with placeholder values.
- CI secrets managed via Vercel/GitHub secret stores, never in config files.

### Detection
- Pre-commit hook scans for high-entropy strings and known key patterns.
- Enforcement: 🛠 Planned (pre-commit hook + CI check). Until enforced, agents must self-check.
- **Severity:** Blocking. Any secret in code is an immediate revert.

## Data Handling

### Data Classification

Revis stores personal creative content. This data is highly sensitive — manuscripts
represent authors' livelihood and intellectual property.

| Category        | Examples                                    | Storage               | Logging  |
|-----------------|---------------------------------------------|-----------------------|----------|
| Manuscript data | Episodes (content_json, content_text)       | Supabase (encrypted)  | NEVER    |
| Creative metadata | Codex entries, contradictions, foreshadowing | Supabase (encrypted) | Redacted |
| User identity   | Email, name, avatar                         | Supabase Auth         | Redacted |
| Usage data      | Analysis jobs, token counts, writing time   | Supabase              | Allowed  |
| Preferences     | Settings, notification toggles              | Supabase              | Allowed  |
| Auth tokens     | JWT, session cookies                        | httpOnly cookies      | NEVER    |

### Rules

- **Manuscript content is never written to logs, error reports, or analytics.**
  Truncate to first 50 characters maximum if context is needed for debugging.
- **Codex entry details are redacted in logs.** Log `codex_entry_id` and `category`, not content.
- Data export includes all user data in JSON format.
  Export files are generated server-side and served via signed Supabase Storage URLs.
- Data import validates format and schema before processing.
  Malformed imports are rejected with a clear user message.
- "계정 삭제" requires a confirmation dialog. Soft delete with 30-day retention.
  After 30 days, hard delete all user data including manuscripts, codex, and analysis results.

### LLM Data Handling

This is the most sensitive security area. Authors' manuscripts are sent to external LLMs.

| Rule | Detail |
|------|--------|
| Scope | Only the specific episode text requested for analysis is sent to the LLM |
| Codex context | Relevant codex summaries (not full entries) are included for RAG |
| No training | OpenAI API: data not used for model training (default API policy) |
| No logging by provider | API calls use zero-data-retention endpoints where available |
| User disclosure | Terms of Service clearly state: "원고 데이터는 분석 목적으로만 AI에 전달되며, 외부 학습에 사용되지 않습니다" |
| Opt-out (Phase 2) | "AI 분석 시 원고 전송 범위" 설정 제공 고려 |

## Authentication & Authorization

### Authentication

- Supabase Auth with social login (Google, Kakao).
- JWT stored in `httpOnly`, `Secure`, `SameSite=Lax` cookies.
- Session refresh via Supabase proxy in `proxy.ts`.
- No custom auth implementation. Supabase Auth handles all flows.

### Authorization — Two-Level Ownership Check

1. **Application level:** API middleware verifies `user → work` ownership chain.
2. **Database level:** PostgreSQL RLS re-verifies ownership.

```
Ownership chain: User → Works → (Episodes, Codex, Contradictions, Analysis Jobs, ...)
```

| Rule | Detail |
|------|--------|
| Every API route | Must call `requireAuth()` and `requireWorkOwnership()` |
| Every Server Action | Must verify user identity and resource ownership |
| RLS on all tables | `user_id = auth.uid()` on works; sub-tables via `work_id IN (SELECT ...)` |
| No admin bypass | No superuser routes in MVP. Admin access is direct DB access only |

## Input Validation

| Input Source | Validation Method |
|-------------|-------------------|
| API request body | Zod schema validation at the route handler boundary |
| URL params | Zod parsing with `z.string().uuid()` for IDs |
| Form data | Zod schema in Server Action |
| File uploads | MIME type check + size limit (10MB) server-side |
| Supabase query results | Type assertion via Zod or manual mapping |
| ProseMirror JSON | Schema validation before storage |

### Rules
- SQL injection mitigated by Supabase client's parameterized queries.
  Never construct raw SQL strings.
- XSS mitigated by React's default escaping + CSP headers.
  Never use `dangerouslySetInnerHTML` without sanitization.
- CSRF mitigated by `SameSite` cookies + Server Actions (automatic token validation).
- Write API soft throttle: write-heavy episode APIs (`autosave`, `versions`, `rollback`)
  use a process-local 60 requests/minute sliding window per user. This is best-effort
  only and not a strict cross-instance abuse defense on serverless infrastructure.

## Dependency Security

- Dependencies pinned to exact versions in `package.json` (no `^` or `~`).
- `pnpm audit` run in CI. Known vulnerabilities block deployment.
- Dependabot or Renovate configured to flag CVEs.
- No new dependency added without checking for known vulnerabilities.
- Transitive dependencies reviewed periodically via `pnpm ls --depth=2`.

## Build & Release

- Vercel handles deployment. `main` branch → production, PRs → preview deployments.
- Environment variables strictly separated: staging vs production.
- Source maps uploaded to Sentry for error deobfuscation (not publicly accessible).
- CSP (Content Security Policy) headers are generated per-request in `proxy.ts` using
  an explicit source allowlist strategy (`script-src 'self' 'unsafe-inline'`) with
  Vercel observability and Supabase endpoints included as needed.

## API Security

| Header | Value | Purpose |
|--------|-------|---------|
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` | Force HTTPS |
| `X-Content-Type-Options` | `nosniff` | Prevent MIME sniffing |
| `X-Frame-Options` | `DENY` | Prevent clickjacking |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Limit referrer leakage |

## Reporting Vulnerabilities

If an agent or human discovers a security vulnerability:
1. Do NOT commit a fix publicly before assessment.
2. Document in a private exec plan (marked `[SECURITY]` in title).
3. Escalate to a human engineer immediately.
4. Fix, verify, and only then merge.
