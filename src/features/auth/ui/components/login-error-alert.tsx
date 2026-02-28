"use client";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  CONFIG_MISSING:
    "로그인 설정이 완료되지 않았습니다. 잠시 후 다시 시도해주세요.",
  AUTH_CALLBACK_CODE_MISSING:
    "로그인 인증 코드가 누락되었습니다. 다시 시도해주세요.",
  AUTH_CALLBACK_FAILED:
    "로그인 처리 중 오류가 발생했습니다. 다시 시도해주세요.",
  OAUTH_START_FAILED:
    "소셜 로그인 시작에 실패했습니다. 다시 시도해주세요.",
  OAUTH_REDIRECT_MISSING:
    "로그인 연결 정보를 찾지 못했습니다. 다시 시도해주세요.",
  LOGIN_FAILED: "이메일 또는 비밀번호가 올바르지 않습니다.",
  SIGNUP_FAILED: "회원가입에 실패했습니다. 다시 시도해주세요.",
  RESET_FAILED: "비밀번호 재설정 메일 발송에 실패했습니다.",
  VALIDATION_ERROR: "입력 내용을 확인해주세요.",
  UNEXPECTED_ERROR: "예상치 못한 오류가 발생했습니다. 다시 시도해주세요.",
  EMAIL_NOT_CONFIRMED:
    "이메일 인증이 완료되지 않았습니다. 메일함을 확인해주세요.",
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
