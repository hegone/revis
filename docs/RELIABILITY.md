# Reliability — Performance, Stability & Resilience

> Targets and rules for error rates, performance budgets, and runtime resilience.
> These are enforced via tests, lint, and monitoring.

## Error Budgets

| Metric                  | Target         | Escalation Threshold           |
|-------------------------|----------------|--------------------------------|
| API success rate        | ≥ 99.5%        | < 99.0% → stop shipping, fix  |
| Unhandled JS errors     | < 0.5% sessions| > 1.0% → stop shipping, fix   |
| Autosave success rate   | ≥ 99.9%        | < 99.5% → P0 investigation    |
| Analysis job success    | ≥ 95%          | < 90% → P0 investigation      |

## Page Performance

| Metric                          | Target   | Measurement                        |
|---------------------------------|----------|------------------------------------|
| Landing page LCP                | < 1.5s   | Vercel Analytics / Web Vitals      |
| Editor page load (cold)         | < 2.0s   | Time to interactive (editor ready) |
| Editor page load (warm)         | < 1.0s   | Cached resources                   |
| Dashboard page load             | < 1.5s   | Server Component render            |
| API response time (p95)         | < 500ms  | Vercel function logs               |
| API response time (CRUD, p95)   | < 200ms  | Vercel function logs               |

### Web Vitals Targets

| Metric | Target | Escalation |
|--------|--------|------------|
| LCP (Largest Contentful Paint) | < 2.5s | > 4.0s → P1 fix |
| FID (First Input Delay)        | < 100ms | > 300ms → P1 fix |
| CLS (Cumulative Layout Shift)  | < 0.1  | > 0.25 → P1 fix |
| INP (Interaction to Next Paint)| < 200ms | > 500ms → P1 fix |

Rules:
- No blocking I/O in Server Components that could be parallelized.
- Heavy computation (AI response parsing, large list rendering) deferred to
  Web Workers or chunked with `requestIdleCallback` when on client.
- Images: use Next.js `<Image>` with appropriate sizing and lazy loading.
- Fonts: `display=swap`, preload critical fonts (Noto Sans KR 400).

## Editor Resilience

The editor is the most critical component. Special resilience rules apply.

### Autosave

| Rule | Detail |
|------|--------|
| Debounce | 30 seconds after last input |
| Retry | 3 retries with exponential backoff (2s, 4s, 8s) |
| Offline queue | Buffer saves when offline, flush on reconnect |
| Conflict detection | Version number check on save; warn if server version diverged |
| Content change detection | Hash comparison; no save if content unchanged |
| Visual feedback | Subtle save indicator (checkmark) on success; warning banner on failure |

### Draft Recovery

- Browser `beforeunload` handler warns if unsaved changes exist.
- `localStorage` stores a backup of the current editor state every 60 seconds.
- On editor load: compare localStorage backup with server version.
  If localStorage is newer, offer recovery prompt.
- localStorage backup is cleared on successful server save.

### Tiptap/ProseMirror Stability

- Pin Tiptap and ProseMirror to exact versions. No auto-updates.
- Content serialization (JSON ↔ HTML) tested for round-trip integrity.
- Maximum document size: 100,000 characters. Display warning at 80,000.
- Large paste operations: chunk and validate before inserting.

## Database Resilience

### Supabase / PostgreSQL

- **No destructive migrations.** Every schema change has an explicit migration file.
  Use `supabase migration create` for all schema changes.
- Database migrations are tested in a staging environment before production.
- All multi-table operations use transactions where atomicity matters
  (e.g., codex approval + changelog creation + embedding refresh).
- Row Level Security (RLS) on every table. No exceptions.
  `user → work → (episodes, codex, contradictions, ...)` ownership chain.
- Large queries (codex entries for a prolific work) paginated server-side.
- UNIQUE constraints: `(work_id, episode_number)` on episodes.
- Soft delete for user data (30-day retention before hard delete).

### Version Snapshots

| Trigger | snapshot trigger value |
|---------|----------------------|
| Manual save | `manual` |
| Status change | `status_change` |
| Analysis execution | `analysis` |
| Pre-rollback | `pre_rollback` |

Retention: 50 snapshots per episode max. Oldest auto-triggered deleted first.

## AI Pipeline Resilience

### Analysis Jobs

- All AI operations are asynchronous jobs with status tracking:
  `pending → running → completed | failed | cancelled`
- Job timeout: 120 seconds. Jobs exceeding timeout are marked `failed`.
- Retry policy: 2 automatic retries for transient failures (API timeout, rate limit).
  Permanent failures (invalid input, model error) are not retried.
- Concurrent job limit: 2 per user. Additional requests queued.
- Worker picks jobs via `SELECT ... FOR UPDATE SKIP LOCKED` pattern.

### LLM API Resilience

| Scenario | Response |
|----------|----------|
| OpenAI API timeout | Retry with backoff (3s, 6s, 12s) |
| OpenAI rate limit (429) | Respect `Retry-After` header |
| OpenAI server error (5xx) | Retry up to 2 times |
| Token limit exceeded | Chunk input, process in parts |
| Invalid response format | Log + mark job as failed + notify user |
| Daily cost limit reached | Queue jobs for next day, notify user |

### Cost Controls

| Control | Mechanism |
|---------|-----------|
| Per-user daily limit | usage_counters table, checked before job creation |
| Per-plan monthly limit | Plan-tier limits checked in middleware |
| Global daily budget | `₩50,000/day` hard cap, monitored via structured logs |
| Token usage logging | Every LLM call logged with prompt/completion/cached tokens |
| Prompt caching | System prompt + codex context reuse (90% discount with cached tokens) |

## Authentication & Session Resilience

- Supabase Auth JWT with `httpOnly` cookies.
- Session refresh happens automatically via Supabase client middleware.
- Auth failure during save: retry after session refresh, not silent drop.
- Expired session during editing: show non-blocking banner, preserve local state,
  prompt re-login without losing work.

## File Import Resilience

- File upload size limit: 10MB per file.
- Supported formats validated server-side (not just by extension).
- Large imports processed as async jobs (same pattern as analysis).
- Failed import: original file preserved in Supabase Storage for retry.
- Episode splitting: preview before commit. No silent data loss.

## Memory & Bundle

- Client-side JS bundle: < 200KB first-load (gzipped).
- No memory leaks in editor (Tiptap destroy on unmount).
- Image/file caching bounded (Supabase Storage CDN handles this).
- Editor content not stored in React state beyond Tiptap's internal state.

## Monitoring & Observability

### Tools

| Purpose | Tool | Cost |
|---------|------|------|
| Web analytics | Vercel Analytics | Free (Vercel Pro) |
| User behavior | PostHog (Cloud) | Free (1M events/month) |
| Error tracking | Sentry | Free (5K events/month) |
| Server logging | Vercel Logs + Supabase Logs | Free |

### Critical Traces

Performance traces on critical user journeys:
- Editor load → first keystroke
- Autosave trigger → server confirmation
- Analysis button → job complete → results rendered
- File import → episode list populated

### Alerts

| Metric | Threshold | Action |
|--------|-----------|--------|
| Job queue depth | > 50 pending | Alert via Sentry |
| Job failure rate (1hr) | > 10% | Alert → investigate |
| API p95 latency | > 2s | Alert → investigate |
| LLM daily cost | > ₩50,000 | Hard block + alert |
| DB connection pool | > 80% utilization | Alert → scale |

## Escalation Process

1. Error budget exceeded → freeze feature work, all effort on stability.
2. Performance regression detected → root-cause PR opened within 4 hours.
3. Any P0 issue → exec plan created in `docs/plans/`, progress logged.
4. Data loss incident → immediate rollback, post-mortem within 24 hours.
