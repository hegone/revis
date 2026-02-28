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
