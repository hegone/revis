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
}));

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
    mockGetAuthUserOrNull.mockResolvedValue({ id: "user-123", email: "test@example.com" });
    await expect(LoginPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_REDIRECT");
    expect(mockRedirect).toHaveBeenCalledWith("/dashboard");
  });

  it("renders login form when user is not authenticated", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({}) });
    render(result);
    expect(screen.getByText("Revis")).toBeInTheDocument();
    expect(screen.getByText("작가의 서재에 오신 것을 환영합니다")).toBeInTheDocument();
    expect(screen.getByTestId("social-login-buttons")).toBeInTheDocument();
  });

  it("shows error alert when error query param is present", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({ error: "AUTH_CALLBACK_FAILED" }) });
    render(result);
    const errorAlert = screen.getByTestId("login-error-alert");
    expect(errorAlert).toHaveAttribute("data-error-code", "AUTH_CALLBACK_FAILED");
  });

  it("does not show error alert when no error param", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({}) });
    render(result);
    expect(screen.queryByTestId("login-error-alert")).not.toBeInTheDocument();
  });

  it("passes next query param to SocialLoginButtons", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({ next: "/works/42" }) });
    render(result);
    expect(screen.getByTestId("social-login-buttons")).toHaveAttribute("data-redirect-path", "/works/42");
  });

  it("defaults redirect path to /dashboard when no next param", async () => {
    mockGetAuthUserOrNull.mockResolvedValue(null);
    const result = await LoginPage({ searchParams: Promise.resolve({}) });
    render(result);
    expect(screen.getByTestId("social-login-buttons")).toHaveAttribute("data-redirect-path", "/dashboard");
  });
});
