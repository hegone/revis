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
