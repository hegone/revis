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
    expect(screen.getByRole("button", { name: /google/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /카카오/i })).toBeInTheDocument();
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
