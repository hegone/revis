import { render, screen } from "@testing-library/react";

const mockGetAuthUserOrNull = vi.fn();
vi.mock("@/core/auth/auth-session", () => ({
  getAuthUserOrNull: (...args: unknown[]) => mockGetAuthUserOrNull(...args),
}));

const mockRedirect = vi.fn();
vi.mock("next/navigation", () => ({
  redirect: (...args: unknown[]) => {
    mockRedirect(...args);
    throw new Error("NEXT_REDIRECT");
  },
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock("@/features/auth/ui/components/auth-background", () => ({
  AuthBackground: () => <div data-testid="auth-background" />,
}));

vi.mock("@/features/auth/ui/components/auth-card", () => ({
  AuthCard: ({
    redirectPath,
    errorCode,
  }: {
    redirectPath: string;
    errorCode?: string;
  }) => (
    <div
      data-testid="auth-card"
      data-redirect-path={redirectPath}
      data-error-code={errorCode ?? ""}
    />
  ),
}));

import LoginPage from "../../../../app/(marketing)/login/page";

describe("LoginPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects to /dashboard when user is already authenticated", async () => {
    mockGetAuthUserOrNull.mockResolvedValue({ id: "user-123", email: "test@example.com" });
    await expect(LoginPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_REDIRECT");
    expect(mockRedirect).toHaveBeenCalledWith("/dashboard");
  });

  it("renders auth card when user is not authenticated", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({}) });
    render(result);
    expect(screen.getByTestId("auth-background")).toBeInTheDocument();
    expect(screen.getByTestId("auth-card")).toBeInTheDocument();
  });

  it("passes error code to AuthCard when error query param is present", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({ error: "AUTH_CALLBACK_FAILED" }) });
    render(result);
    expect(screen.getByTestId("auth-card")).toHaveAttribute("data-error-code", "AUTH_CALLBACK_FAILED");
  });

  it("does not pass error code when no error param", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({}) });
    render(result);
    expect(screen.getByTestId("auth-card")).toHaveAttribute("data-error-code", "");
  });

  it("passes next query param as redirectPath to AuthCard", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({ next: "/works/42" }) });
    render(result);
    expect(screen.getByTestId("auth-card")).toHaveAttribute("data-redirect-path", "/works/42");
  });

  it("uses the first next param when query key is repeated", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({
      searchParams: Promise.resolve({ next: ["/works/1", "/works/2"] }),
    });
    render(result);
    expect(screen.getByTestId("auth-card")).toHaveAttribute(
      "data-redirect-path",
      "/works/1",
    );
  });

  it("falls back to /dashboard when next query param is not a path", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({
      searchParams: Promise.resolve({ next: "https://evil.example/phish" }),
    });
    render(result);
    expect(screen.getByTestId("auth-card")).toHaveAttribute(
      "data-redirect-path",
      "/dashboard",
    );
  });

  it("defaults redirect path to /dashboard when no next param", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({}) });
    render(result);
    expect(screen.getByTestId("auth-card")).toHaveAttribute("data-redirect-path", "/dashboard");
  });
});
