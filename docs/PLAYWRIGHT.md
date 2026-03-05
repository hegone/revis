# Playwright

Playwright Test is the canonical browser regression path inside this repository. The committed suite lives under `e2e/` and runs against the local Next.js app defined in `e2e/playwright.config.ts`.

## Setup

- Install the local Playwright package once after cloning or when `e2e/package.json` changes:
  - `pnpm --dir e2e install`
  - The root `pnpm test:e2e` and `pnpm test:e2e:headed` scripts run this bootstrap step automatically, then run the dedicated `e2e/tsconfig.json` typecheck before invoking Playwright.
- Install the Chromium browser once per machine or after Playwright upgrades:
  - `pnpm --dir e2e exec playwright install chromium`
- Base app boot still depends on the local runtime env this app already needs:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- Authenticated E2E additionally needs a dedicated real user:
  - `E2E_USER_EMAIL`
  - `E2E_USER_PASSWORD`
  - These can be exported in the shell or stored in `.env.local` / `.env`. The Playwright auth helper reads both.

## Run

- Full suite:
  - `pnpm test:e2e`
- Unauthenticated only:
  - `pnpm --dir e2e exec playwright test --project=chromium`
- Authenticated only:
  - `pnpm --dir e2e exec playwright test --project=chromium-authenticated`
  - This automatically runs `e2e/setup/auth.setup.ts` first through the `setup-authenticated` project dependency.
- Headed run:
  - `pnpm test:e2e:headed`
- UI mode:
  - `pnpm --dir e2e exec playwright test --ui`

## Files

- Public smoke:
  - `e2e/public-home.smoke.spec.ts`
- Playwright package and config:
  - `e2e/package.json`
  - `e2e/playwright.config.ts`
- Unauthenticated auth-boundary coverage:
  - `e2e/auth-boundary.smoke.spec.ts`
- Authenticated setup and storage state:
  - `e2e/setup/auth.setup.ts`
  - `e2e/.auth/user.json`
- Authenticated smoke:
  - `e2e/authenticated/signed-in.smoke.spec.ts`

## Reports And Traces

- Generate and open an HTML report when you need one:
  - `pnpm --dir e2e exec playwright test --reporter=html`
  - `pnpm --dir e2e exec playwright show-report`
- Failure artifacts are written to:
  - `e2e/playwright-report/`
  - `e2e/test-results/`
- The default config keeps traces on first retry. To inspect one:
  - `pnpm --dir e2e exec playwright show-trace test-results/<test-dir>/trace.zip`
- If you want traces without waiting for a retry:
  - `pnpm --dir e2e exec playwright test --project=chromium --trace on`

## Agent Note

Use Playwright Test for committed, reproducible repo coverage. If you need exploratory browser work with Codex or another agent, use Playwright CLI or the browser automation tooling outside the repo as an ad hoc debugging aid against the running app; do not add global CLI installation steps, extra repo dependencies, or test-only backdoors here.
