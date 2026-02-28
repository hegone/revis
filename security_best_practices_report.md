# Revis Review — Security + Vercel React Best Practices

Scope: current working tree on branch `feat/rev-2-auth-frontend` (auth frontend + auth callback + config).

## Executive Summary

- ✅ Good: Zod validation for auth inputs (`src/features/auth/types.ts`), safe `next` path allowlist in OAuth callback (`app/auth/callback/route.ts`), cookie options default to `HttpOnly` + `SameSite=Lax` with production `Secure` (`src/core/db/supabase/cookie-options.ts`).
- ✅ Next.js 16 proxy: route gating is implemented in `proxy.ts` as `export async function proxy(...)` (`proxy.ts:11`), which matches Next’s `isProxyFile("/proxy" | "/src/proxy")` convention (see `node_modules/next/dist/build/utils.d.ts:145`).
- ⚠️ High: `resolveAppOrigin()` allows request-origin redirects when `NEXT_PUBLIC_APP_URL` is missing/invalid (including in `NODE_ENV=production`), which is an origin-confusion / open-redirect footgun for auth flows.
- ✅ Fixed: `next` query param is now sanitized to path-only before any post-auth navigation.
- ⚠️ Medium: Multiple boundary `catch {}` blocks return generic errors without any structured logging, which violates the repo’s “no silent catch” principle and makes incident triage hard.
- ⚠️ Perf (Medium): Login background uses `setState` on every `mousemove` (and the landing page uses `setState` on every `scroll`), which is a common source of unnecessary re-renders.

## Findings (Security)

### [SEC-001] Email login redirect path not sanitized (post-auth open redirect/phishing risk)

- Severity: **Medium**
- Location: `app/(marketing)/login/page.tsx:26-33`, `src/features/auth/ui/components/auth-card.tsx:183-189`
- Evidence:
  - Login reads `next` from query and passes it as `redirectPath` (`app/(marketing)/login/page.tsx:29-31`).
  - After successful email login, the client navigates via `router.push(redirectPath)` (`src/features/auth/ui/components/auth-card.tsx:186`).
- Impact:
  - If a user is tricked into visiting `/login?next=https://attacker.example/...`, a successful login can navigate them to an attacker-controlled destination (phishing flow).
- Fix (minimal):
  - Apply the same allowlist used elsewhere: only allow a path that starts with `/` and does not start with `//`; otherwise default to `/dashboard`.
  - Do this at the Server Component boundary (`app/(marketing)/login/page.tsx`) so the client never receives an unsafe `redirectPath`.

### [SEC-002] Production origin confusion if `NEXT_PUBLIC_APP_URL` is missing/invalid

- Severity: **High**
- Location: `src/core/config/app-origin.ts:12-18`
- Evidence:
  - In production, `resolveAppOrigin()` only prefers `NEXT_PUBLIC_APP_URL` when it is valid; otherwise it falls through to `requestOrigin` if parseable.
- Impact:
  - If `NEXT_PUBLIC_APP_URL` is unset/misconfigured in production, redirects in `app/auth/callback/route.ts` can follow attacker-controlled Host/origin, enabling open-redirect and auth-flow confusion.
- Fix (minimal):
  - Fail closed in production: if `NODE_ENV=production` and `NEXT_PUBLIC_APP_URL` is missing/invalid, throw (or return a hardcoded safe fallback) rather than trusting `requestOrigin`.
  - Add a production-only env validation test that enforces `NEXT_PUBLIC_APP_URL` presence.

### [SEC-003] CSP currently requires `style-src 'unsafe-inline'` due to inline styles

- Severity: **Medium**
- Location: `next.config.mjs:11-15`, plus heavy inline `style={{...}}` usage in auth UI (example: `src/features/auth/ui/components/auth-card.tsx:219-227`).
- Evidence:
  - CSP includes `style-src 'self' 'unsafe-inline' ...` (`next.config.mjs:12`).
- Impact:
  - Weakens CSP’s defense-in-depth against XSS by allowing inline style injection.
- Fix (incremental):
  - Migrate inline styles to Tailwind classes / CSS variables so CSP can remove `'unsafe-inline'` later.
  - If inline styles must remain, consider nonce-based styles (requires a broader CSP strategy).

### [SEC-004] Silent `catch {}` at auth boundaries (no logging)

- Severity: **Medium**
- Location: `src/features/auth/actions.ts:49-57`, `101-109`, `144-153`, `222-230`, and `src/features/auth/ui/components/auth-card.tsx:211-215`
- Evidence:
  - Multiple `catch { ... }` blocks return a generic error message without logging or attaching a correlation ID.
- Impact:
  - Operational debugging becomes guesswork; auth incidents are harder to triage.
- Fix (minimal):
  - Log errors at the boundary using the project’s structured logger policy (avoid manuscript content; auth flows should avoid logging passwords/tokens).
  - If a logger is not yet implemented in `src/core/utils/`, add one (or add a minimal server-only logger wrapper) before expanding logging.

### [SEC-005] CSP included `script-src 'unsafe-eval'` in production (Fixed)

- Severity: **Medium** (historical; fixed in this branch)
- Location: `next.config.mjs:11`
- Evidence:
  - CSP now sets `script-src 'self'` (no `'unsafe-eval'`).
- Impact:
  - Reduces CSP’s XSS mitigation value (enables eval-like execution paths if a script injection occurs).
- Fix (incremental):
  - Keep `'unsafe-eval'` out unless a concrete runtime constraint requires it.

## Findings (Vercel React / Next.js Performance)

### [PERF-001] `mousemove` → `setState` causes re-render on every event (login background)

- Severity: **Medium**
- Location: `src/features/auth/ui/components/auth-background.tsx:6-18`
- Evidence:
  - `handleMouseMove` calls `setMouse(...)` on every mousemove.
- Impact:
  - Frequent re-renders + large blurred layers can degrade responsiveness on low-end devices.
- Fix (minimal):
  - Follow Vercel rule `rerender-use-ref-transient-values`: track mouse position in a `useRef` and update DOM styles via a ref (optionally throttled by `requestAnimationFrame`).

### [PERF-002] `scroll` → `setState` without transition (landing page)

- Severity: **Low-Medium**
- Location: `app/(marketing)/page.tsx:136-140`
- Evidence:
  - `setScrolled(window.scrollY > 48)` runs on every scroll event.
- Fix (minimal):
  - Wrap the update in `startTransition` (Vercel rule `rerender-transitions`) or gate updates to only when the boolean actually changes.

## Validation Performed

- `pnpm typecheck`
- `pnpm lint`
- `pnpm test`
