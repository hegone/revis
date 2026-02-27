# REV-2 인증 프론트엔드 실행 계획

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Google/Kakao 소셜 로그인 UI, 로그인 페이지, 로그아웃 UI, 최소 대시보드 스텁을 구현하여 REV-2의 프론트엔드 수락 기준을 충족한다.

**Architecture:** 로그인 페이지는 `(marketing)` 라우트 그룹 내 Server Component로 인증 상태를 확인하고 이미 로그인된 경우 리다이렉트한다. OAuth 트리거는 Client Component에서 Supabase Browser Client의 `signInWithOAuth`를 호출하여 해당 provider로 브라우저를 리다이렉트한다. 인증 콜백 처리는 기존 `app/auth/callback/route.ts`가 수행하고, 성공 시 `(auth)` 라우트 그룹의 대시보드에 도착한다. 미들웨어(`middleware.ts`)가 비인증 접근을 `/login`으로 차단하는 기능은 이미 구현 완료.

**Tech Stack:** Next.js 16 App Router, TypeScript strict, Tailwind CSS, shadcn/ui (Button), `@supabase/ssr` (browser client), Vitest + React Testing Library

**Status:** Pending
**Author:** Agent
**Created:** 2026-02-27
**Linear:** REV-2
**Depends On:** `plan-rev-2-auth-social-login-and-middleware-backend.md` (완료)

---

## Context

### 이미 구현된 백엔드 (REV-2 Backend Plan 완료)

| 항목 | 파일 | 비고 |
|------|------|------|
| OAuth 콜백 핸들러 | `app/auth/callback/route.ts` | code exchange → 세션 쿠키 생성 → 리다이렉트 |
| 로그아웃 API | `app/api/auth/logout/route.ts` | POST → signOut → 쿠키 정리 |
| 인증 미들웨어 | `middleware.ts` | 보호 경로 → `/login?next=` 리다이렉트 |
| 인증 유틸 | `src/core/auth/auth-session.ts` | `requireAuth`, `getAuthUserOrNull`, `AuthError` |
| 브라우저 클라이언트 | `src/core/db/supabase/client.ts` | `createBrowserSupabaseClient()` |
| DB 사용자 동기화 | `supabase/migrations/*_rev2_*` | `auth.users` → `public.users` 트리거 |

### 프론트엔드에서 추가 구현 필요 사항

| 항목 | 상태 |
|------|------|
| `/login` 페이지 (소셜 로그인 버튼) | **미구현** |
| 로그인 에러 표시 (`?error=` 쿼리 파라미터) | **미구현** |
| `(marketing)` 라우트 그룹 | **미구현** |
| `(auth)` 라우트 그룹 + 최소 레이아웃 | **미구현** |
| `/dashboard` 스텁 페이지 (로그인 후 랜딩 대상) | **미구현** |
| 로그아웃 UI | **미구현** |
| 랜딩 페이지 CTA → `/login` 링크 연결 | **미구현** |
| globals.css 디자인 토큰 확장 | **미완성** (5개만 정의됨) |
| Tailwind 색상 토큰 매핑 | **미완성** (4개만 매핑됨) |

### Non-Goals

- 대시보드 기능 구현 (작품 목록, 통계 등) — 별도 이슈
- 에디터, 코덱스, 설정 등 보호 라우트 내 페이지 — 별도 이슈
- 다크 모드 — Phase 2
- 네이버 로그인 — Supabase에서 미지원 (`Unsupported provider` 확인됨)

---

## Steps

### Task 1: 디자인 토큰 확장 & Tailwind 매핑

**Files:**
- Modify: `app/globals.css`
- Modify: `tailwind.config.ts`

**Step 1: globals.css에 인증 UI에 필요한 CSS 변수 추가**

`app/globals.css`의 `:root` 블록을 확장한다. 기존 7개 변수를 유지하고 누락된 토큰을 추가한다.

```css
:root {
  /* Core — 기존 유지 */
  --bg: #fafaf7;
  --surface: #ffffff;
  --ink: #1e293b;
  --ink-muted: #475569;
  --coral: #f0625e;
  --line-soft: #e2e8f0;
  --radius: 0.75rem;

  /* Core — 신규 추가 */
  --ink-light: #475569;
  --coral-dark: #d94a47;
  --coral-light: #fef1f0;

  /* Backgrounds */
  --bg-alt: #f3f2ee;
  --border: #e8e6e1;
  --border-light: #f0eeea;

  /* Semantic */
  --error: #dc2626;
  --warning: #f59e0b;
  --success: #10b981;
  --info: #3b82f6;

  /* Elevation */
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 14px;
  --shadow-sm: 0 1px 4px rgba(30, 41, 59, 0.06);
  --shadow-md: 0 6px 24px rgba(30, 41, 59, 0.06);
  --shadow-lg: 0 12px 40px rgba(30, 41, 59, 0.06);
}
```

> Note: 기존 `--ink-muted: #475569`는 DESIGN.md 기준 `--ink-light` 값과 동일하다.
> DESIGN.md에서 `--ink-muted`는 `#94A3B8`이다. 기존 값이 잘못 매핑된 것이므로 `--ink-muted`를 `#94a3b8`로 수정한다.

**Step 2: Tailwind 색상 토큰 매핑 확장**

`tailwind.config.ts`의 `theme.extend.colors`에 인증 UI에 필요한 매핑을 추가한다.

```typescript
colors: {
  background: "var(--bg)",
  foreground: "var(--ink)",
  surface: "var(--surface)",
  coral: {
    DEFAULT: "var(--coral)",
    dark: "var(--coral-dark)",
    light: "var(--coral-light)",
  },
  ink: {
    DEFAULT: "var(--ink)",
    light: "var(--ink-light)",
    muted: "var(--ink-muted)",
  },
  border: "var(--border)",
  "border-light": "var(--border-light)",
  "bg-alt": "var(--bg-alt)",
  error: "var(--error)",
  warning: "var(--warning)",
  success: "var(--success)",
  info: "var(--info)",
},
borderRadius: {
  lg: "var(--radius-lg)",
  md: "var(--radius-md)",
  sm: "var(--radius-sm)",
},
boxShadow: {
  sm: "var(--shadow-sm)",
  md: "var(--shadow-md)",
  lg: "var(--shadow-lg)",
},
```

**Step 3: 빌드 검증**

Run: `pnpm typecheck`
Expected: PASS (CSS/Tailwind 변경이므로 타입 에러 없음)

**Step 4: 커밋**

```bash
git add app/globals.css tailwind.config.ts
git commit -m "style: expand design tokens and Tailwind color mappings for auth UI"
```

---

### Task 2: shadcn/ui Button 컴포넌트 설치 & 커스터마이징

**Files:**
- Create: `src/core/ui/button.tsx` (shadcn CLI가 생성)
- Verify: `components.json` (이미 존재, 수정 불필요)

**Step 1: shadcn CLI로 Button 추가**

```bash
pnpm dlx shadcn@latest add button
```

Expected: `src/core/ui/button.tsx` 파일 생성, `@radix-ui/react-slot` 의존성 설치

**Step 2: Button 변형을 Revis 디자인 시스템에 맞게 커스터마이징**

`src/core/ui/button.tsx`에서 shadcn 기본 variants를 Revis 디자인 토큰으로 교체한다.

필요한 variants:
- `coral` (default): coral 배경, 흰색 텍스트, hover시 coral-dark
- `secondary`: surface 배경, ink 텍스트, border
- `ghost`: 투명 배경, ink 텍스트, hover시 bg-alt
- `outline`: 투명 배경, border, ink 텍스트

```typescript
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        coral:
          "bg-coral text-white shadow-sm hover:bg-coral-dark",
        secondary:
          "bg-surface text-foreground border border-border shadow-sm hover:bg-bg-alt",
        ghost:
          "text-foreground hover:bg-bg-alt",
        outline:
          "border border-border bg-transparent text-foreground hover:bg-bg-alt",
        link: "text-coral underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3 text-xs",
        lg: "h-11 rounded-md px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "coral",
      size: "default",
    },
  }
);
```

**Step 3: 빌드 검증**

Run: `pnpm typecheck`
Expected: PASS

**Step 4: 커밋**

```bash
git add src/core/ui/button.tsx package.json pnpm-lock.yaml
git commit -m "feat: add shadcn/ui Button with Revis design system variants"
```

---

### Task 3: (marketing) 라우트 그룹 생성 & 랜딩 페이지 이동

**Files:**
- Create: `app/(marketing)/layout.tsx`
- Move: `app/page.tsx` → `app/(marketing)/page.tsx`

**Step 1: (marketing) 레이아웃 생성**

```typescript
// app/(marketing)/layout.tsx
export default function MarketingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
```

라우트 그룹은 URL에 영향을 주지 않으므로 `/`는 그대로 동작한다.

**Step 2: 랜딩 페이지 이동**

```bash
mkdir -p app/\(marketing\)
mv app/page.tsx app/\(marketing\)/page.tsx
```

**Step 3: 개발 서버에서 `/` 접근 확인**

Run: `pnpm build`
Expected: PASS, `/` 경로가 정상 렌더링

**Step 4: 커밋**

```bash
git add app/\(marketing\)/layout.tsx app/\(marketing\)/page.tsx
git rm app/page.tsx 2>/dev/null || true
git commit -m "refactor: create (marketing) route group and move landing page"
```

> Note: `git mv`가 아닌 `mv` 후 `git add` + `git rm`으로 처리. Next.js App Router의 라우트 그룹 괄호 디렉토리는 셸 이스케이프 필요.

---

### Task 4: 로그인 에러 알림 컴포넌트

**Files:**
- Create: `src/features/auth/ui/components/login-error-alert.tsx`
- Create: `src/features/auth/ui/components/login-error-alert.test.tsx`

**Step 1: 실패하는 테스트 작성**

```typescript
// src/features/auth/ui/components/login-error-alert.test.tsx
import { render, screen } from "@testing-library/react";
import { LoginErrorAlert } from "./login-error-alert";

describe("LoginErrorAlert", () => {
  it("displays mapped message for AUTH_CALLBACK_CODE_MISSING", () => {
    render(<LoginErrorAlert errorCode="AUTH_CALLBACK_CODE_MISSING" />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("로그인 인증 코드가 누락되었습니다");
  });

  it("displays mapped message for AUTH_CALLBACK_FAILED", () => {
    render(<LoginErrorAlert errorCode="AUTH_CALLBACK_FAILED" />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("로그인 처리 중 오류가 발생했습니다");
  });

  it("displays fallback message for unknown error code", () => {
    render(<LoginErrorAlert errorCode="SOMETHING_UNEXPECTED" />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("알 수 없는 오류가 발생했습니다");
  });
});
```

**Step 2: 테스트 실패 확인**

Run: `pnpm test src/features/auth/ui/components/login-error-alert.test.tsx`
Expected: FAIL — 모듈을 찾을 수 없음

**Step 3: 최소 구현**

```typescript
// src/features/auth/ui/components/login-error-alert.tsx
"use client";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  AUTH_CALLBACK_CODE_MISSING:
    "로그인 인증 코드가 누락되었습니다. 다시 시도해주세요.",
  AUTH_CALLBACK_FAILED:
    "로그인 처리 중 오류가 발생했습니다. 다시 시도해주세요.",
};

interface LoginErrorAlertProps {
  errorCode: string;
}

/**
 * Displays an auth error message based on a URL query error code.
 * Used on the login page to show feedback from failed OAuth callbacks.
 */
export function LoginErrorAlert({ errorCode }: LoginErrorAlertProps) {
  const errorMessage =
    AUTH_ERROR_MESSAGES[errorCode] ??
    "알 수 없는 오류가 발생했습니다. 다시 시도해주세요.";

  return (
    <div
      role="alert"
      className="mb-4 rounded-md border border-error/20 bg-error/5 px-4 py-3 text-sm text-error"
    >
      {errorMessage}
    </div>
  );
}
```

**Step 4: 테스트 통과 확인**

Run: `pnpm test src/features/auth/ui/components/login-error-alert.test.tsx`
Expected: 3 tests PASS

**Step 5: 커밋**

```bash
git add src/features/auth/ui/components/login-error-alert.tsx \
       src/features/auth/ui/components/login-error-alert.test.tsx
git commit -m "feat: add LoginErrorAlert component for auth callback errors"
```

---

### Task 5: 소셜 로그인 버튼 컴포넌트

**Files:**
- Create: `src/features/auth/ui/components/social-login-buttons.tsx`
- Create: `src/features/auth/ui/components/social-login-buttons.test.tsx`

**Step 1: 실패하는 테스트 작성**

```typescript
// src/features/auth/ui/components/social-login-buttons.test.tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SocialLoginButtons } from "./social-login-buttons";

const mockSignInWithOAuth = vi.fn().mockResolvedValue({ data: {}, error: null });

vi.mock("@/core/db/supabase/client", () => ({
  createBrowserSupabaseClient: () => ({
    auth: {
      signInWithOAuth: mockSignInWithOAuth,
    },
  }),
}));

describe("SocialLoginButtons", () => {
  beforeEach(() => {
    mockSignInWithOAuth.mockClear();
  });

  it("renders Google and Kakao login buttons", () => {
    render(<SocialLoginButtons redirectPath="/dashboard" />);

    expect(
      screen.getByRole("button", { name: /google/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /카카오/i }),
    ).toBeInTheDocument();
  });

  it("calls signInWithOAuth with google provider on click", async () => {
    const user = userEvent.setup();
    render(<SocialLoginButtons redirectPath="/dashboard" />);

    await user.click(screen.getByRole("button", { name: /google/i }));

    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "google",
        options: expect.objectContaining({
          redirectTo: expect.stringContaining("/auth/callback"),
        }),
      }),
    );
  });

  it("calls signInWithOAuth with kakao provider on click", async () => {
    const user = userEvent.setup();
    render(<SocialLoginButtons redirectPath="/dashboard" />);

    await user.click(screen.getByRole("button", { name: /카카오/i }));

    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "kakao",
        options: expect.objectContaining({
          redirectTo: expect.stringContaining("/auth/callback"),
        }),
      }),
    );
  });

  it("encodes the redirectPath in the callback URL", async () => {
    const user = userEvent.setup();
    render(<SocialLoginButtons redirectPath="/works/123/editor" />);

    await user.click(screen.getByRole("button", { name: /google/i }));

    expect(mockSignInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          redirectTo: expect.stringContaining(
            encodeURIComponent("/works/123/editor"),
          ),
        }),
      }),
    );
  });
});
```

**Step 2: 테스트 실패 확인**

Run: `pnpm test src/features/auth/ui/components/social-login-buttons.test.tsx`
Expected: FAIL

**Step 3: 최소 구현**

```typescript
// src/features/auth/ui/components/social-login-buttons.tsx
"use client";

import { createBrowserSupabaseClient } from "@/core/db/supabase/client";
import { Button } from "@/core/ui/button";

interface SocialLoginButtonsProps {
  redirectPath: string;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}

function KakaoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3C6.48 3 2 6.36 2 10.44c0 2.62 1.75 4.93 4.38 6.24l-1.12 4.1a.3.3 0 0 0 .45.33l4.7-3.1c.52.07 1.05.1 1.59.1 5.52 0 10-3.36 10-7.5S17.52 3 12 3z"
        fill="#3C1E1E"
      />
    </svg>
  );
}

/**
 * Social login buttons for Google and Kakao OAuth.
 * Triggers Supabase signInWithOAuth which redirects the browser to the provider.
 */
export function SocialLoginButtons({ redirectPath }: SocialLoginButtonsProps) {
  const handleSocialLogin = async (provider: "google" | "kakao") => {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectPath)}`,
      },
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <Button
        variant="outline"
        className="h-11 w-full gap-3 text-sm font-medium"
        onClick={() => handleSocialLogin("google")}
      >
        <GoogleIcon />
        Google로 계속하기
      </Button>

      <Button
        variant="outline"
        className="h-11 w-full gap-3 bg-[#FEE500] text-[#191919] border-[#FEE500] text-sm font-medium hover:bg-[#FDD835] hover:border-[#FDD835]"
        onClick={() => handleSocialLogin("kakao")}
      >
        <KakaoIcon />
        카카오로 계속하기
      </Button>
    </div>
  );
}
```

> Note: 카카오 버튼은 카카오 브랜드 가이드라인에 따라 `#FEE500` 배경을 사용한다.
> 이는 의도적인 브랜드 색상 하드코딩이며 디자인 시스템 토큰 위반이 아니다.

**Step 4: 테스트 통과 확인**

Run: `pnpm test src/features/auth/ui/components/social-login-buttons.test.tsx`
Expected: 4 tests PASS

**Step 5: 커밋**

```bash
git add src/features/auth/ui/components/social-login-buttons.tsx \
       src/features/auth/ui/components/social-login-buttons.test.tsx
git commit -m "feat: add SocialLoginButtons component with Google and Kakao OAuth"
```

---

### Task 6: 로그인 페이지 조립

**Files:**
- Create: `app/(marketing)/login/page.tsx`
- Create: `src/app/(marketing)/login/page.test.tsx`

**Step 1: 실패하는 테스트 작성**

```typescript
// src/app/(marketing)/login/page.test.tsx
import { render, screen } from "@testing-library/react";

// Mock auth session (server-side)
const mockGetAuthUserOrNull = vi.fn();
vi.mock("@/core/auth/auth-session", () => ({
  getAuthUserOrNull: (...args: unknown[]) => mockGetAuthUserOrNull(...args),
}));

// Mock next/navigation
const mockRedirect = vi.fn();
vi.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => {
    mockRedirect(...args);
    throw new Error("NEXT_REDIRECT");
  },
}));

// Mock child client components to isolate page logic
vi.mock("@/features/auth/ui/components/social-login-buttons", () => ({
  SocialLoginButtons: ({ redirectPath }: { redirectPath: string }) => (
    <div data-testid="social-login-buttons" data-redirect-path={redirectPath} />
  ),
}));

vi.mock("@/features/auth/ui/components/login-error-alert", () => ({
  LoginErrorAlert: ({ errorCode }: { errorCode: string }) => (
    <div data-testid="login-error-alert" data-error-code={errorCode} />
  ),
}));

import LoginPage from "../../../../app/(marketing)/login/page";

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects to /dashboard when user is already authenticated", async () => {
    mockGetAuthUserOrNull.mockResolvedValue({
      id: "user-123",
      email: "test@example.com",
    });

    await expect(
      LoginPage({ searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("NEXT_REDIRECT");

    expect(mockRedirect).toHaveBeenCalledWith("/dashboard");
  });

  it("renders login form when user is not authenticated", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);

    const result = await LoginPage({
      searchParams: Promise.resolve({}),
    });
    const { container } = render(result);

    expect(screen.getByText("Revis")).toBeInTheDocument();
    expect(
      screen.getByText("작가의 서재에 오신 것을 환영합니다"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("social-login-buttons")).toBeInTheDocument();
  });

  it("shows error alert when error query param is present", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);

    const result = await LoginPage({
      searchParams: Promise.resolve({ error: "AUTH_CALLBACK_FAILED" }),
    });
    render(result);

    const errorAlert = screen.getByTestId("login-error-alert");
    expect(errorAlert).toHaveAttribute(
      "data-error-code",
      "AUTH_CALLBACK_FAILED",
    );
  });

  it("does not show error alert when no error param", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);

    const result = await LoginPage({
      searchParams: Promise.resolve({}),
    });
    render(result);

    expect(screen.queryByTestId("login-error-alert")).not.toBeInTheDocument();
  });

  it("passes next query param to SocialLoginButtons", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);

    const result = await LoginPage({
      searchParams: Promise.resolve({ next: "/works/42" }),
    });
    render(result);

    expect(screen.getByTestId("social-login-buttons")).toHaveAttribute(
      "data-redirect-path",
      "/works/42",
    );
  });

  it("defaults redirect path to /dashboard when no next param", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);

    const result = await LoginPage({
      searchParams: Promise.resolve({}),
    });
    render(result);

    expect(screen.getByTestId("social-login-buttons")).toHaveAttribute(
      "data-redirect-path",
      "/dashboard",
    );
  });
});
```

**Step 2: 테스트 실패 확인**

Run: `pnpm test src/app/\(marketing\)/login/page.test.tsx`
Expected: FAIL

**Step 3: 로그인 페이지 구현**

```typescript
// app/(marketing)/login/page.tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUserOrNull } from "@/core/auth/auth-session";
import { SocialLoginButtons } from "@/features/auth/ui/components/social-login-buttons";
import { LoginErrorAlert } from "@/features/auth/ui/components/login-error-alert";

export const metadata: Metadata = {
  title: "로그인 — Revis",
  description: "Revis에 로그인하여 작품 관리를 시작하세요.",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const authenticatedUser = await getAuthUserOrNull();

  if (authenticatedUser) {
    redirect("/dashboard");
  }

  const { next, error } = await searchParams;
  const redirectPath = next ?? "/dashboard";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-[400px] rounded-lg border border-border bg-surface p-8 shadow-md">
        {/* Brand */}
        <div className="mb-8 text-center">
          <h1 className="font-display text-3xl tracking-tight text-foreground">
            Revis
          </h1>
          <p className="mt-2 text-sm text-ink-light">
            작가의 서재에 오신 것을 환영합니다
          </p>
        </div>

        {/* Error alert */}
        {error && <LoginErrorAlert errorCode={error} />}

        {/* Social login */}
        <SocialLoginButtons redirectPath={redirectPath} />

        {/* Terms notice */}
        <p className="mt-6 text-center text-xs leading-relaxed text-ink-muted">
          로그인 시{" "}
          <a href="/terms" className="underline hover:text-foreground">
            이용약관
          </a>{" "}
          및{" "}
          <a href="/privacy" className="underline hover:text-foreground">
            개인정보처리방침
          </a>
          에 동의합니다.
        </p>

        {/* Home link */}
        <p className="mt-4 text-center text-xs text-ink-muted">
          <a
            href="/"
            className="transition-colors hover:text-foreground"
          >
            ← 홈으로 돌아가기
          </a>
        </p>
      </div>
    </div>
  );
}
```

**Step 4: 테스트 통과 확인**

Run: `pnpm test src/app/\(marketing\)/login/page.test.tsx`
Expected: 6 tests PASS

**Step 5: 커밋**

```bash
git add app/\(marketing\)/login/page.tsx \
       src/app/\(marketing\)/login/page.test.tsx
git commit -m "feat: add login page with social login buttons and error handling"
```

---

### Task 7: 로그아웃 버튼 컴포넌트

**Files:**
- Create: `src/features/auth/ui/components/logout-button.tsx`
- Create: `src/features/auth/ui/components/logout-button.test.tsx`

**Step 1: 실패하는 테스트 작성**

```typescript
// src/features/auth/ui/components/logout-button.test.tsx
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LogoutButton } from "./logout-button";

const mockPush = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

describe("LogoutButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders a logout button", () => {
    render(<LogoutButton />);

    expect(
      screen.getByRole("button", { name: "로그아웃" }),
    ).toBeInTheDocument();
  });

  it("calls logout API and redirects on success", async () => {
    const user = userEvent.setup();
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true });

    render(<LogoutButton />);
    await user.click(screen.getByRole("button", { name: "로그아웃" }));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith("/api/auth/logout", {
        method: "POST",
      });
      expect(mockPush).toHaveBeenCalledWith("/login");
      expect(mockRefresh).toHaveBeenCalled();
    });
  });

  it("redirects to login even when fetch fails", async () => {
    const user = userEvent.setup();
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error("Network error"),
    );

    render(<LogoutButton />);
    await user.click(screen.getByRole("button", { name: "로그아웃" }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/login");
    });
  });

  it("shows loading state while logging out", async () => {
    const user = userEvent.setup();
    let resolveLogout: (value: { ok: boolean }) => void;
    (global.fetch as ReturnType<typeof vi.fn>).mockReturnValue(
      new Promise((resolve) => {
        resolveLogout = resolve;
      }),
    );

    render(<LogoutButton />);
    await user.click(screen.getByRole("button", { name: "로그아웃" }));

    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("button")).toHaveTextContent("로그아웃 중...");

    resolveLogout!({ ok: true });

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/login");
    });
  });
});
```

**Step 2: 테스트 실패 확인**

Run: `pnpm test src/features/auth/ui/components/logout-button.test.tsx`
Expected: FAIL

**Step 3: 최소 구현**

```typescript
// src/features/auth/ui/components/logout-button.tsx
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/core/ui/button";

/**
 * Logout button that calls the server logout API and redirects to login.
 * Falls back to redirect even on network failure to clear client state.
 */
export function LogoutButton() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const handleLogout = async () => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (response.ok) {
        router.push("/login");
        router.refresh();
      }
    } catch {
      router.push("/login");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleLogout}
      disabled={isLoading}
    >
      {isLoading ? "로그아웃 중..." : "로그아웃"}
    </Button>
  );
}
```

**Step 4: 테스트 통과 확인**

Run: `pnpm test src/features/auth/ui/components/logout-button.test.tsx`
Expected: 4 tests PASS

**Step 5: 커밋**

```bash
git add src/features/auth/ui/components/logout-button.tsx \
       src/features/auth/ui/components/logout-button.test.tsx
git commit -m "feat: add LogoutButton component with loading state and error fallback"
```

---

### Task 8: (auth) 라우트 그룹 & 대시보드 스텁

**Files:**
- Create: `app/(auth)/layout.tsx`
- Create: `app/(auth)/dashboard/page.tsx`

**Step 1: (auth) 레이아웃 구현**

보호 라우트의 공통 레이아웃. 상단에 Revis 로고와 로그아웃 버튼을 배치한다.
미들웨어가 이미 인증 체크를 수행하므로 레이아웃에서 추가 인증 체크는 불필요하다.

```typescript
// app/(auth)/layout.tsx
import { LogoutButton } from "@/features/auth/ui/components/logout-button";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b border-border px-6 py-3">
        <a
          href="/dashboard"
          className="font-display text-lg tracking-tight text-foreground"
        >
          Revis
        </a>
        <LogoutButton />
      </header>
      <main>{children}</main>
    </div>
  );
}
```

**Step 2: 대시보드 스텁 페이지 구현**

로그인 후 랜딩 대상. 인증된 사용자 정보를 표시하여 소셜 로그인 성공을 검증할 수 있도록 한다.

```typescript
// app/(auth)/dashboard/page.tsx
import type { Metadata } from "next";
import { requireAuth } from "@/core/auth/auth-session";

export const metadata: Metadata = {
  title: "대시보드 — Revis",
};

export default async function DashboardPage() {
  const authenticatedUser = await requireAuth();

  return (
    <div className="mx-auto max-w-3xl p-8">
      <h1 className="font-serif text-2xl text-foreground">대시보드</h1>
      <p className="mt-2 text-ink-light">
        {authenticatedUser.email ?? "사용자"}님, 환영합니다.
      </p>
      <p className="mt-6 text-sm text-ink-muted">
        작품 관리, 에디터, 코덱스 등의 기능이 곧 추가됩니다.
      </p>
    </div>
  );
}
```

**Step 3: 빌드 검증**

Run: `pnpm typecheck`
Expected: PASS

Run: `pnpm build`
Expected: PASS — `/dashboard` 라우트가 생성되고, 미들웨어에 의해 비인증 접근이 `/login`으로 리다이렉트됨

**Step 4: 커밋**

```bash
git add app/\(auth\)/layout.tsx app/\(auth\)/dashboard/page.tsx
git commit -m "feat: add (auth) route group layout with dashboard stub page"
```

---

### Task 9: 랜딩 페이지 CTA 연결 & 최종 검증

**Files:**
- Modify: `app/(marketing)/page.tsx`

**Step 1: 랜딩 페이지 CTA를 `/login`으로 연결**

`app/(marketing)/page.tsx`에서 "무료로 시작" / "무료로 시작하기" 버튼 및 요금제 CTA를 `<a href="/login">` 또는 `onClick` → `window.location.href = "/login"`으로 교체한다.

변경 대상 (grep 결과 기준):
- **Line ~212**: 네비게이션 CTA 버튼 `<button className="btn-coral">무료로 시작</button>`
  → `<a href="/login" className="btn-coral" style={...}>무료로 시작</a>`
- **Line ~235**: 모바일 네비게이션 CTA
  → `<a href="/login" ...>무료로 시작</a>`
- **Line ~290**: 히어로 섹션 CTA `<button className="btn-coral">무료로 시작하기</button>`
  → `<a href="/login" className="btn-coral" style={...}>무료로 시작하기 {I.arrow}</a>`
- **Line ~778**: 마지막 CTA 섹션
  → `<a href="/login" className="btn-coral" style={...}>무료로 시작하기 {I.arrow}</a>`

각 `<button>` → `<a>` 전환 시 기존 `className`과 `style` 속성을 그대로 유지한다.

**Step 2: 전체 검증 실행**

Run: `pnpm typecheck && pnpm lint && pnpm test`
Expected: ALL PASS

**Step 3: 커밋**

```bash
git add app/\(marketing\)/page.tsx
git commit -m "feat: wire landing page CTAs to /login route"
```

---

## Acceptance Criteria (Overall)

- [ ] 구글 로그인 버튼 클릭 → Google OAuth 화면 → 콜백 → 대시보드 진입 성공
- [ ] 카카오 로그인 버튼 클릭 → Kakao OAuth 화면 → 콜백 → 대시보드 진입 성공
- [ ] 비인증 상태에서 `/dashboard`, `/works`, `/editor`, `/codex`, `/settings` 접근 시 `/login` 리다이렉트
- [ ] 로그인 후 `/login` 재접근 시 `/dashboard`로 리다이렉트
- [ ] 로그아웃 → `/login` 이동 → 보호 경로 접근 불가
- [ ] OAuth 콜백 에러 시 로그인 페이지에 에러 메시지 표시
- [ ] 랜딩 페이지 "무료로 시작" CTA → `/login` 이동
- [ ] `pnpm typecheck` 통과
- [ ] `pnpm lint` 통과
- [ ] `pnpm test` 통과

## Decision Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-02-27 | 네이버 로그인 제외 | Supabase에서 미지원 확인됨 (`Unsupported provider`). 별도 커스텀 OIDC 구성이 필요하며 REV-2 범위 외 |
| 2026-02-27 | 소셜 로그인 버튼은 `features/auth/ui/components/`에 배치 | `core/ui/`는 범용 컴포넌트, 로그인 관련 UI는 인증 도메인 특화이므로 feature module 패턴 적용 |
| 2026-02-27 | 카카오 버튼 브랜드 색상(`#FEE500`) 직접 사용 | 카카오 브랜드 가이드라인 준수가 디자인 시스템 토큰 원칙보다 우선. 의도적 예외로 코드 주석 표기 |
| 2026-02-27 | 대시보드는 스텁 페이지만 구현 | REV-2 범위는 인증 흐름 검증까지. 대시보드 본격 구현은 별도 이슈 |
| 2026-02-27 | `(marketing)` 레이아웃은 패스스루 | 랜딩 페이지와 로그인 페이지가 각자 전체 레이아웃을 가지므로 공통 chrome 불필요 |
| 2026-02-27 | Client Component에서 `core/db/supabase/client.ts` 직접 import 허용 | `signInWithOAuth`는 브라우저 리다이렉트 전용이며 DB 접근이 아님. 아키텍처 의도(Client→Server Action→DB)와 충돌하지 않음 |

## Risks & Open Questions

- [ ] OAuth provider 콘솔 설정(Google, Kakao)이 Supabase에 올바르게 등록되어 있어야 실제 로그인 동작. 설정 미완료 시 코드는 정상이나 OAuth 시작 자체가 실패함
- [ ] 카카오 로그인의 경우 Kakao Developers 콘솔에서 Redirect URI(`/auth/callback`)를 등록해야 함
- [ ] 네이버 로그인이 Linear 이슈 수락 기준에 포함되어 있으나 Supabase 미지원. 이슈 수정 또는 커스텀 OIDC 연동 결정 필요
- [ ] 기존 랜딩 페이지(`app/page.tsx`)가 인라인 스타일 + 하드코딩 색상을 대량 사용. 이번 계획에서는 CTA 링크만 수정하고 스타일 리팩토링은 별도 이슈로 분리
- [ ] `(auth)` 라우트 그룹 레이아웃에 사이드바 등 본격적인 앱 셸은 추후 대시보드/에디터 구현 시 확장 예정
