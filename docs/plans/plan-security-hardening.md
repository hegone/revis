# Security Hardening Fix Plan

> **Triggered by:** Security audit findings (2026-03-01)
> **Scope:** 5 validated findings across auth, editor, CSP, and rate limiting
> **Linear:** (assign issue after review)

---

## Finding Validation Summary

| # | Severity | Finding | Valid? | Adjusted Severity |
|---|----------|---------|--------|-------------------|
| 1 | High | Manuscript in plaintext localStorage | Yes (accepted risk) | Medium |
| 2 | Medium | Autosave accepts unbounded payloads | Yes | Medium-Low |
| 3 | Medium | Auth error mapping enables email enumeration | Yes | Medium |
| 4 | Medium | CSP allows `unsafe-inline` | Yes (Next.js constraint) | Medium |
| 5 | Low | No app-layer rate limiting | Yes (documented but not implemented) | Low-Medium |

### Finding 1 — Downgrade Rationale

localStorage backup is an **intentional crash recovery feature** documented in CLAUDE.md
("localStorage backup every 60 seconds for crash recovery"). Full encryption would require
a key management scheme that either (a) uses the user's password (not available — social
login), or (b) stores the key somewhere equally accessible to XSS. The most practical
mitigation is to tighten CSP (Finding 4) to reduce XSS risk, add a short TTL on backups,
and document this as accepted risk.

### Finding 5 — Upgrade Rationale

`docs/SECURITY.md` claims "60 requests/minute per user via Vercel Edge Middleware" but no
rate limiting exists (Next.js 16 renamed middleware to `proxy.ts`, and the existing `proxy.ts`
has no rate limiting logic). Either implement it or remove the claim.
Upgraded to Low-Medium because the gap between documented and actual state is itself a risk.

---

## Step 1 — Normalize Auth Error Messages (Finding 3)

**Files:** `src/features/auth/actions.ts`

**What:** Replace the `mapSupabaseAuthError` function so it returns uniform error messages
that do not distinguish between "email not found", "wrong password", "email not confirmed",
and "already registered".

**Changes:**

```typescript
// BEFORE (actions.ts:272-288)
function mapSupabaseAuthError(supabaseMessage: string): string {
  if (supabaseMessage.includes("Invalid login credentials")) {
    return "이메일 또는 비밀번호가 올바르지 않습니다.";
  }
  if (supabaseMessage.includes("Email not confirmed")) {
    return "이메일 인증이 완료되지 않았습니다. 메일함을 확인해주세요.";
  }
  if (supabaseMessage.includes("User already registered")) {
    return "이미 가입된 이메일 주소입니다.";
  }
  // ...
}

// AFTER — context-aware uniform messages
function mapLoginError(supabaseMessage: string): string {
  if (supabaseMessage.includes("rate limit")) {
    return "너무 많은 요청이 발생했습니다. 잠시 후 다시 시도해주세요.";
  }
  return "이메일 또는 비밀번호가 올바르지 않습니다.";
}

function mapSignupError(supabaseMessage: string): string {
  if (supabaseMessage.includes("Password should be at least")) {
    return "비밀번호는 8자 이상이어야 합니다.";
  }
  if (supabaseMessage.includes("rate limit")) {
    return "너무 많은 요청이 발생했습니다. 잠시 후 다시 시도해주세요.";
  }
  // Uniform message — do not reveal whether email exists
  return "회원가입을 처리할 수 없습니다. 입력 정보를 확인 후 다시 시도해주세요.";
}

function mapForgotPasswordError(supabaseMessage: string): string {
  if (supabaseMessage.includes("rate limit")) {
    return "너무 많은 요청이 발생했습니다. 잠시 후 다시 시도해주세요.";
  }
  // Always return success-like message — do not reveal email existence
  return "오류가 발생했습니다. 다시 시도해주세요.";
}
```

Additionally, `forgotPasswordAction` should always return `{ success: true }` even on
Supabase error (to prevent email existence probing via timing/response difference):

```typescript
// forgotPasswordAction — always return success to prevent oracle
if (error) {
  logger.warn("auth.forgot_password.suppressed_error", { message: error.message });
  return { success: true }; // Do NOT reveal whether email exists
}
```

**Tests:** Update auth action tests to verify uniform error messages.

**Risk:** Users who genuinely have an unconfirmed email won't get a specific hint. Mitigation:
send a re-confirmation email automatically when "Email not confirmed" is the error, but still
return the generic message to the client.

---

## Step 2 — Add Size Limits to Autosave Schema (Finding 2)

**Files:** `app/api/works/[workId]/episodes/[episodeId]/route.ts`

**What:** Add `.max()` constraints to `content_text` and a structural check on `content_json`.

**Changes:**

```typescript
// Define sensible limits based on product constraints
// Korean web novel episodes typically max out at ~15,000 chars
// ProseMirror JSON is roughly 3-5x the text size
const MAX_CONTENT_TEXT_LENGTH = 100_000;  // ~100K chars generous ceiling
const MAX_CONTENT_JSON_SIZE = 5_000_000;  // ~5MB JSON ceiling

const autosaveBodySchema = z.object({
  content_json: z.unknown().refine(
    (val) => {
      const serialized = JSON.stringify(val);
      return serialized !== undefined && serialized.length <= MAX_CONTENT_JSON_SIZE;
    },
    { message: "에디터 콘텐츠가 허용 크기를 초과합니다." },
  ),
  content_text: z.string().max(MAX_CONTENT_TEXT_LENGTH, {
    message: `본문은 ${MAX_CONTENT_TEXT_LENGTH.toLocaleString()}자를 초과할 수 없습니다.`,
  }),
  writing_time_delta_seconds: z.number().int().nonnegative().max(86_400, {
    message: "집필 시간 증분 값이 유효하지 않습니다.",
  }),
  client_version: z.number().int().positive().optional(),
}).refine((value) => value.client_version !== undefined, {
  path: ["client_version"],
  message: "클라이언트 버전(client_version)이 필요합니다.",
});
```

**Also:** Add the same `MAX_CONTENT_TEXT_LENGTH` to the version snapshot endpoint body if
applicable, and to Server Actions in `features/works/actions.ts` that accept content.

**Tests:** Add tests for oversized payload rejection (400 response).

---

## Step 3 — Implement Nonce-Based CSP via `proxy.ts` (Finding 4)

**Files:** `proxy.ts` (existing), `next.config.mjs`

> **Next.js 16 note:** `middleware.ts` was renamed to `proxy.ts` with an exported `proxy()`
> function. This project already has a `proxy.ts` at the project root handling auth redirects.
> The CSP nonce logic must be integrated into the existing `proxy()` function.
>
> Reference: [Next.js 16 CSP Guide](https://nextjs.org/docs/app/guides/content-security-policy),
> [proxy.ts file convention](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)

**What:** Replace `'unsafe-inline'` in `script-src` with per-request nonces. Keep
`'unsafe-inline'` for `style-src` as a pragmatic concession (Tiptap/ProseMirror generates
inline styles via client-side DOM manipulation — nonces only work for server-rendered tags).

**Approach — Integrate nonce generation into existing `proxy.ts`:**

The existing `proxy()` currently only handles auth redirects for protected routes. The CSP
nonce must be set on **all** HTML-serving requests (not just protected ones), so the nonce
logic goes at the top of the function, before the auth check.

```typescript
// proxy.ts (modify existing file)
import { createServerClient } from "@supabase/ssr";
import { NextRequest, NextResponse } from "next/server";
import { getPublicEnvironment } from "@/core/config/env";
import { getSupabaseSessionCookieOptions } from "@/core/db/supabase/cookie-options";

const PROTECTED_ROUTE_PREFIXES = ["/works", "/editor", "/codex", "/dashboard", "/settings"];

function buildCspHeader(nonce: string): string {
  const isDev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    // 'strict-dynamic' allows scripts loaded by trusted (nonced) scripts
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // style-src keeps 'unsafe-inline' — Tiptap/ProseMirror injects inline styles
    // via client-side DOM manipulation; nonces only apply to server-rendered tags
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    "upgrade-insecure-requests",
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  // --- CSP nonce (applies to all HTML-serving requests) ---
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const cspHeaderValue = buildCspHeader(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeaderValue);

  // --- Auth redirect for protected routes (existing logic) ---
  const isProtectedRoute = PROTECTED_ROUTE_PREFIXES.some(
    (routePrefix) =>
      request.nextUrl.pathname === routePrefix ||
      request.nextUrl.pathname.startsWith(`${routePrefix}/`),
  );

  if (!isProtectedRoute) {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", cspHeaderValue);
    return response;
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", cspHeaderValue);

  // ... existing Supabase auth check and redirect logic unchanged ...

  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
```

**Key implementation details:**

1. **Nonce on both request AND response headers.** Next.js reads the `x-nonce` from request
   headers to inject nonces into framework scripts. The `Content-Security-Policy` header on
   the response enforces the policy in the browser.

2. **`'strict-dynamic'`** allows scripts loaded by nonced scripts to execute without their
   own nonces. This is critical for Next.js code-splitting and dynamic imports.

3. **`'unsafe-eval'` in dev only.** React uses `eval` in development for enhanced error
   stacks. Not needed in production.

4. **Dynamic rendering requirement.** When using nonces, pages must be dynamically rendered
   (no static generation). Pages that need nonce protection should call `await connection()`
   from `next/server` or otherwise opt into dynamic rendering. Evaluate whether this is
   acceptable for landing/marketing pages — if not, those routes can be excluded from the
   nonce matcher and use the static CSP from `next.config.mjs` instead.

5. **Remove CSP from `next.config.mjs`.** The `securityHeaders` array and `headers()`
   function in `next.config.mjs` should be removed since `proxy.ts` now owns CSP. Other
   security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
   `Permissions-Policy`) can stay in `next.config.mjs` or move to `proxy.ts`.

6. **Matcher excludes API routes and prefetches.** API routes don't serve HTML and don't
   need nonces. Prefetch requests are excluded per Next.js recommendation.

**`style-src 'unsafe-inline'` — accepted limitation:**

Tiptap/ProseMirror generates inline styles at runtime via DOM manipulation (e.g.,
`element.style.minHeight = "..."`) which cannot carry nonces. Nonces only work for
`<style>` tags rendered server-side. This is safe-enough: style injection without script
execution has very limited exploit surface (CSS exfiltration attacks are theoretical and
require specific preconditions).

**Tests:** Verify nonce appears in response headers; verify `x-nonce` is readable from
Server Components via `headers()`.

**Alternative considered — SRI (Subresource Integrity):**

Next.js 16 offers experimental `sri: { algorithm: "sha256" }` in `next.config.mjs` which
allows hash-based CSP with static generation. However, it's experimental, webpack-only
(not Turbopack), and doesn't protect against inline script injection. Nonces are the
stronger choice for this application's threat model.

---

## Step 4 — Harden Local Backup with TTL and Cleanup (Finding 1)

**Files:** `src/features/editor/ui/hooks/use-local-backup.ts`

**What:** Add a TTL (time-to-live) to backup entries and auto-expire stale backups.
Document the accepted risk.

**Changes:**

```typescript
const BACKUP_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function readBackupFromStorage(key: string): BackupEntry | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = localStorage.getItem(key);
    if (!stored) return null;

    const parsed = JSON.parse(stored) as BackupEntry;
    if (!parsed.savedAt) {
      localStorage.removeItem(key);
      return null;
    }

    // Expire stale backups to limit exposure window
    const age = Date.now() - new Date(parsed.savedAt).getTime();
    if (age > BACKUP_TTL_MS) {
      localStorage.removeItem(key);
      return null;
    }

    return parsed;
  } catch {
    localStorage.removeItem(key);
    return null;
  }
}
```

**Also add cleanup on successful server save:** When autosave succeeds (server confirms),
clear the localStorage backup immediately since the server now has the latest content.

**Documentation:** Add a comment block at the top of `use-local-backup.ts`:

```typescript
/**
 * SECURITY NOTE — Accepted Risk (2026-03-01)
 *
 * This hook stores manuscript content in plaintext localStorage for crash
 * recovery. This content is accessible to:
 * - XSS payloads (mitigated by CSP nonce policy — see proxy.ts)
 * - Browser extensions with storage permissions
 * - Local device access
 *
 * Full encryption is not feasible because:
 * - Social login users have no password to derive a key from
 * - Any key stored client-side is equally accessible to the above threats
 *
 * Mitigations:
 * - 24-hour TTL on backup entries
 * - Backup cleared on successful server save
 * - CSP nonce policy prevents most XSS vectors
 */
```

---

## Step 5 — Implement App-Layer Rate Limiting (Finding 5)

**Files:** `proxy.ts` (extend from Step 3), `docs/SECURITY.md`

**What:** Add rate limiting for write-heavy API endpoints. Since `proxy.ts` in Next.js 16
runs on the **Node.js runtime** (not Edge), traditional in-memory rate limiting is viable
per server instance.

> **Next.js 16 note:** `proxy.ts` runs on Node.js runtime, not Edge. This means in-memory
> rate limiting structures persist for the lifetime of the server process (unlike Edge
> functions which are stateless). On Vercel serverless, instances are recycled, so
> in-memory state is best-effort rather than strict.

**Pragmatic approach:**

Supabase Auth already rate-limits auth endpoints server-side. The gap is on write
endpoints (autosave, version creation, rollback) which proceed directly after auth.

```typescript
// In proxy.ts — add rate limiting for API write paths
// Note: proxy.ts matcher from Step 3 excludes /api routes.
// Rate limiting for API routes needs a separate approach.
const RATE_LIMITED_API_PATHS = [
  /^\/api\/works\/[^/]+\/episodes\/[^/]+$/, // autosave PATCH
  /^\/api\/works\/[^/]+\/episodes\/[^/]+\/versions$/,
  /^\/api\/works\/[^/]+\/episodes\/[^/]+\/rollback$/,
];
```

**Option A (recommended for Vercel):** Use `@vercel/firewall` or Vercel WAF rules for
rate limiting. This is infrastructure-level and doesn't require code changes.

**Option B (code-level):** Use `@upstash/ratelimit` with Upstash Redis for distributed
rate limiting. This works correctly across serverless instances.

**Option C (minimal):** Per-instance in-memory `Map` with sliding window in a shared
utility imported by each API route. Since `proxy.ts` matcher excludes `/api` routes
(per Step 3), rate limiting for API routes should be applied at the route handler level,
not in `proxy.ts`.

**Important architectural note:** The Step 3 matcher excludes `/api` routes from `proxy.ts`
(they don't need CSP nonces). Rate limiting for API routes should therefore be implemented
as a shared utility function called at the top of each write route handler, not in
`proxy.ts` itself.

**Documentation fix:** Update `docs/SECURITY.md:110` to reflect actual implementation
state. Remove the "60 requests/minute via Vercel Edge Middleware" claim until it's
implemented, or implement it and update the claim to match reality.

---

## Step 6 — Validate Open Question: Preview Origin Trust

**Files:** `src/core/config/app-origin.ts`, `src/features/auth/actions.ts`

**What:** Verify that on Vercel, `x-forwarded-host` is sanitized. If confirmed, document
this as infrastructure-dependent. If not confirmed, add an allowlist.

**Analysis:** `resolveAppOrigin` for preview deployments (line 13-15) trusts the
`requestOrigin` parameter, which is derived from `x-forwarded-host` in `actions.ts:179-183`.
On Vercel, these headers are set by the edge network and cannot be spoofed by clients.
However, if the code were deployed to a different platform, this would be a vulnerability.

**Recommendation:** Add a comment documenting the Vercel dependency. No code change needed
unless deploying to non-Vercel infrastructure:

```typescript
// SECURITY: On Vercel, x-forwarded-host is set by the edge network and is
// trusted. If deploying to a different platform, validate this header against
// an allowlist of known deployment hosts.
if (isPreviewDeployment) {
  // ...
}
```

---

## Execution Order

| Priority | Step | Finding | Effort | Risk if Deferred |
|----------|------|---------|--------|------------------|
| P0 | Step 1 | #3 Auth enumeration | Small (~1h) | Active vulnerability |
| P0 | Step 2 | #2 Unbounded payloads | Small (~1h) | Resource abuse vector |
| P1 | Step 3 | #4 CSP nonce | Medium (~3h) | XSS defense-in-depth |
| P1 | Step 4 | #1 Local backup TTL | Small (~1h) | Accepted risk hardening |
| P2 | Step 5 | #5 Rate limiting | Medium-Large (~4h) | Cost amplification |
| P2 | Step 6 | OQ#1 Origin trust | Tiny (~15min) | Documentation only |

Steps 1 and 2 can be done in parallel (independent files).
Step 3 modifies `proxy.ts` for CSP nonces. Step 5 handles rate limiting separately
(API-route-level utility, since API routes are excluded from the `proxy.ts` matcher).
Step 4 is independent.

---

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-03-01 | Downgrade Finding 1 to Medium | Intentional crash recovery feature; encryption not feasible with social login |
| 2026-03-01 | Keep `style-src 'unsafe-inline'` | Tiptap/ProseMirror generates runtime inline styles; nonces not applicable |
| 2026-03-01 | `forgotPasswordAction` always returns success | Standard anti-enumeration pattern for password reset flows |
| 2026-03-01 | Upgrade Finding 5 to Low-Medium | Documented claim without implementation is worse than no claim |
