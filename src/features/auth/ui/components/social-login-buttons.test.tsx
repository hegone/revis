import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SocialLoginButtons } from "./social-login-buttons";
import { socialLoginAction } from "@/features/auth/actions";

vi.mock("@/features/auth/actions", () => ({
  socialLoginAction: vi.fn(),
}));

describe("SocialLoginButtons", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(socialLoginAction).mockResolvedValue({
      success: true,
      data: { url: "https://provider.example.com/oauth/start" },
    });
  });

  it("renders Google and Kakao login buttons", () => {
    render(<SocialLoginButtons redirectPath="/dashboard" />);
    expect(screen.getByRole("button", { name: /google/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /kakao/i })).toBeInTheDocument();
  });

  it("shows short labels in login variant", () => {
    render(<SocialLoginButtons redirectPath="/dashboard" variant="login" />);
    expect(screen.getByRole("button", { name: /google/i })).toHaveTextContent("Google");
    expect(screen.getByRole("button", { name: /kakao/i })).toHaveTextContent("Kakao");
  });

  it("shows signup labels in signup variant", () => {
    render(<SocialLoginButtons redirectPath="/dashboard" variant="signup" />);
    expect(screen.getByRole("button", { name: /google/i })).toHaveTextContent("Google로 시작");
    expect(screen.getByRole("button", { name: /kakao/i })).toHaveTextContent("Kakao로 시작");
  });

  it("starts google social login via server action on click", async () => {
    const user = userEvent.setup();
    render(<SocialLoginButtons redirectPath="/dashboard" />);
    await user.click(screen.getByRole("button", { name: /google/i }));
    expect(socialLoginAction).toHaveBeenCalledWith("google", "/dashboard");
  });

  it("starts kakao social login via server action on click", async () => {
    const user = userEvent.setup();
    render(<SocialLoginButtons redirectPath="/dashboard" />);
    await user.click(screen.getByRole("button", { name: /kakao/i }));
    expect(socialLoginAction).toHaveBeenCalledWith("kakao", "/dashboard");
  });

  it("passes redirectPath to server action unchanged", async () => {
    const user = userEvent.setup();
    render(<SocialLoginButtons redirectPath="/works/123/editor" />);
    await user.click(screen.getByRole("button", { name: /google/i }));
    expect(socialLoginAction).toHaveBeenCalledWith(
      "google",
      "/works/123/editor",
    );
  });

  it("shows mapped error when social login action fails", async () => {
    vi.mocked(socialLoginAction).mockResolvedValue({
      success: false,
      error: {
        code: "OAUTH_START_FAILED",
        message: "소셜 로그인 시작에 실패했습니다. 다시 시도해주세요.",
      },
    });
    const user = userEvent.setup();
    render(<SocialLoginButtons redirectPath="/dashboard" />);
    await user.click(screen.getByRole("button", { name: /google/i }));
    expect(
      screen.getByText("소셜 로그인 시작에 실패했습니다. 다시 시도해주세요."),
    ).toBeInTheDocument();
  });

  it("re-enables buttons and shows error when social login action throws", async () => {
    vi.mocked(socialLoginAction).mockRejectedValue(new Error("Action failed"));
    const user = userEvent.setup();
    render(<SocialLoginButtons redirectPath="/dashboard" />);
    await user.click(screen.getByRole("button", { name: /google/i }));
    expect(
      screen.getByText("예상치 못한 오류가 발생했습니다. 다시 시도해주세요."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /google/i })).toBeEnabled();
    expect(screen.getByRole("button", { name: /kakao/i })).toBeEnabled();
  });
});
