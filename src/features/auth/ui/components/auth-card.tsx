"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/core/utils/cn";
import { logger } from "@/core/utils/logger";
import { Button } from "@/core/ui/button";
import { SocialLoginButtons } from "@/features/auth/ui/components/social-login-buttons";
import { LoginErrorAlert } from "@/features/auth/ui/components/login-error-alert";
import { FloatingInput } from "@/core/ui/floating-input";
import { PasswordStrengthMeter } from "@/features/auth/ui/components/password-strength-meter";
import {
  emailLoginAction,
  emailSignupAction,
  forgotPasswordAction,
} from "@/features/auth/actions";
import type { AuthMode } from "@/features/auth/types";

/* ── Icons ── */
function MailIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
      <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
      <path d="M17.479 17.499A10.75 10.75 0 0 1 2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.168-5.078" />
      <line x1="2" x2="22" y1="2" y2="22" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

/* ── Main Component ── */
interface AuthCardProps {
  redirectPath: string;
  errorCode?: string;
}

export function AuthCard({ redirectPath, errorCode }: AuthCardProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [penName, setPenName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [animKey, setAnimKey] = useState(0);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setShowPassword(false);
    setPassword("");
    setErrorMessage(null);
    setSuccessMessage(null);
    setAnimKey((prev) => prev + 1);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData(event.currentTarget);

      if (mode === "login") {
        const actionResult = await emailLoginAction(formData);
        if (actionResult.success) {
          const safeRedirectPath =
            redirectPath.startsWith("/") && !redirectPath.startsWith("//")
              ? redirectPath
              : "/dashboard";
          router.push(safeRedirectPath);
          return;
        }
        setErrorMessage(actionResult.error.message);
      } else if (mode === "signup") {
        formData.set("agreedToTerms", String(agreedToTerms));
        const actionResult = await emailSignupAction(formData);
        if (actionResult.success) {
          setSuccessMessage(
            "가입 확인 메일을 발송했습니다. 메일함을 확인해주세요.",
          );
          return;
        }
        setErrorMessage(actionResult.error.message);
      } else {
        const actionResult = await forgotPasswordAction(formData);
        if (actionResult.success) {
          setSuccessMessage(
            "비밀번호 재설정 링크를 발송했습니다. 메일함을 확인해주세요.",
          );
          return;
        }
        setErrorMessage(actionResult.error.message);
      }
    } catch (error: unknown) {
      logger.error("auth.form_submit.unexpected_error", { mode }, error);
      setErrorMessage("오류가 발생했습니다. 다시 시도해주세요.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="auth-animated relative z-10 w-full max-w-[400px] rounded-3xl border border-white/55 px-9 pb-8 pt-9 max-sm:mx-2 max-sm:px-[22px] max-sm:py-7"
      style={{
        background: "rgba(255,255,255,0.65)",
        backdropFilter: "blur(48px) saturate(1.5)",
        WebkitBackdropFilter: "blur(48px) saturate(1.5)",
        boxShadow:
          "0 24px 80px rgba(30,41,59,0.05), 0 8px 24px rgba(30,41,59,0.03), inset 0 0 0 0.5px rgba(255,255,255,0.4)",
      }}
    >
      {/* Logo */}
      <div className="mb-7 flex items-center justify-center gap-[9px]">
        <div className="flex h-[30px] w-[30px] items-center justify-center rounded-lg bg-foreground font-display text-[15px] font-bold text-white">
          R
        </div>
        <span className="font-display text-[21px] font-semibold tracking-[0.3px] text-foreground">
          Revis
        </span>
      </div>

      {/* Tab switcher */}
      {mode !== "forgot" && (
        <div className="mb-[26px] flex gap-1 rounded-xl bg-bg-alt p-1">
          {(
            [
              { key: "login", label: "로그인" },
              { key: "signup", label: "회원가입" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={cn(
                "auth-animated flex-1 cursor-pointer rounded-[10px] border-none bg-none px-0 py-2.5 font-sans text-sm transition-all duration-250 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2",
                mode === tab.key
                  ? "bg-surface font-semibold text-foreground shadow-sm"
                  : "font-normal text-ink-muted",
              )}
              style={{
                transitionTimingFunction: "cubic-bezier(.16,1,.3,1)",
              }}
              onClick={() => switchMode(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* URL-based error */}
      {errorCode && !errorMessage && <LoginErrorAlert errorCode={errorCode} />}

      {/* Action error */}
      {errorMessage && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-error/20 bg-error/5 px-4 py-3 text-sm text-error"
        >
          {errorMessage}
        </div>
      )}

      {/* Success message */}
      {successMessage && (
        <div
          role="status"
          className="mb-4 rounded-md border border-success/20 bg-success/5 px-4 py-3 text-sm text-success"
        >
          {successMessage}
        </div>
      )}

      {/* ── LOGIN ── */}
      {mode === "login" && (
        <div
          key={`login-${animKey}`}
          className="auth-animated animate-[auth-fade-in_0.35s_ease_both]"
        >
          <div className="mb-[26px] text-center">
            <h1 className="mb-1 font-serif text-[21px] font-bold tracking-[-0.3px] text-foreground">
              다시 돌아오셨군요
            </h1>
            <p className="text-[13px] font-light text-ink-muted">
              당신의 세계관이 기다리고 있습니다.
            </p>
          </div>

          <div className="mb-[22px]">
            <SocialLoginButtons
              redirectPath={redirectPath}
              variant="login"
            />
          </div>

          <div className="mb-[22px] flex items-center gap-3">
            <div className="h-px flex-1 bg-border-light" />
            <span className="font-mono text-[10px] tracking-[1.5px] text-ink-muted">
              OR
            </span>
            <div className="h-px flex-1 bg-border-light" />
          </div>

          <form onSubmit={handleSubmit}>
            <FloatingInput
              icon={<MailIcon />}
              label="이메일 주소"
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <FloatingInput
              icon={<LockIcon />}
              label="비밀번호"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="flex cursor-pointer border-none bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:rounded"
                  aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              }
            />

            <div className="-mt-1.5 mb-[22px] text-right">
              <button
                type="button"
                className="auth-animated bg-none border-none cursor-pointer text-xs font-medium text-coral transition-all duration-200 hover:text-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:rounded"
                style={{
                  background:
                    "linear-gradient(var(--coral), var(--coral)) no-repeat 0 100% / 0 1px",
                  paddingBottom: 1,
                }}
                onMouseEnter={(event) => {
                  (event.currentTarget as HTMLElement).style.backgroundSize =
                    "100% 1px";
                }}
                onMouseLeave={(event) => {
                  (event.currentTarget as HTMLElement).style.backgroundSize =
                    "0 1px";
                }}
                onClick={() => switchMode("forgot")}
              >
                비밀번호를 잊으셨나요?
              </button>
            </div>

            <Button
              type="submit"
              variant="coral"
              disabled={isSubmitting}
              className="relative h-12 w-full gap-2 overflow-hidden rounded-xl text-[15px] font-semibold"
            >
              {isSubmitting ? "로그인 중..." : "로그인"}
              {!isSubmitting && <ArrowIcon />}
              <span
                className="auth-animated pointer-events-none absolute inset-0 animate-[auth-shimmer_3s_ease-in-out_infinite]"
                style={{
                  background:
                    "linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.12) 50%, transparent 60%)",
                  backgroundSize: "200% 100%",
                }}
              />
            </Button>
          </form>

          <p className="mt-[22px] text-center text-[13px] font-light text-ink-muted">
            아직 계정이 없으신가요?{" "}
            <button
              type="button"
              className="auth-animated border-none bg-none cursor-pointer text-[13px] font-medium text-coral transition-all duration-200 hover:text-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:rounded"
              onClick={() => switchMode("signup")}
            >
              회원가입
            </button>
          </p>
        </div>
      )}

      {/* ── SIGNUP ── */}
      {mode === "signup" && (
        <div
          key={`signup-${animKey}`}
          className="auth-animated animate-[auth-fade-in_0.35s_ease_both]"
        >
          <div className="mb-[26px] text-center">
            <h1 className="mb-1 font-serif text-[21px] font-bold tracking-[-0.3px] text-foreground">
              창작의 여정을 시작하세요
            </h1>
            <p className="text-[13px] font-light text-ink-muted">
              무료로 시작하고, 필요할 때 업그레이드하세요.
            </p>
          </div>

          <div className="mb-[22px]">
            <SocialLoginButtons
              redirectPath={redirectPath}
              variant="signup"
            />
          </div>

          <div className="mb-[22px] flex items-center gap-3">
            <div className="h-px flex-1 bg-border-light" />
            <span className="font-mono text-[10px] tracking-[1.5px] text-ink-muted">
              OR
            </span>
            <div className="h-px flex-1 bg-border-light" />
          </div>

          <form onSubmit={handleSubmit}>
            <FloatingInput
              icon={<UserIcon />}
              label="필명 또는 닉네임"
              name="penName"
              autoComplete="nickname"
              value={penName}
              onChange={(event) => setPenName(event.target.value)}
            />
            <FloatingInput
              icon={<MailIcon />}
              label="이메일 주소"
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <FloatingInput
              icon={<LockIcon />}
              label="비밀번호 (8자 이상)"
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="flex cursor-pointer border-none bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:rounded"
                  aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              }
            />

            <PasswordStrengthMeter password={password} />

            <div className="mb-[22px] flex items-start gap-2.5">
              <button
                type="button"
                className={cn(
                  "auth-animated mt-px flex h-[18px] w-[18px] flex-shrink-0 cursor-pointer items-center justify-center rounded-[5px] border-[1.5px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-offset-2",
                  agreedToTerms
                    ? "scale-[1.08] border-coral bg-coral"
                    : "border-border bg-surface",
                )}
                style={{
                  transitionTimingFunction: "cubic-bezier(.16,1,.3,1)",
                }}
                onClick={() => setAgreedToTerms(!agreedToTerms)}
                aria-label="이용약관 동의"
                aria-checked={agreedToTerms}
                role="checkbox"
              >
                {agreedToTerms && (
                  <span className="flex text-white">
                    <CheckIcon />
                  </span>
                )}
              </button>
              <span className="text-xs font-light leading-relaxed text-ink-light">
                <a
                  href="/terms"
                  target="_blank"
                  className="text-xs font-medium text-coral hover:text-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:rounded"
                >
                  이용약관
                </a>
                과{" "}
                <a
                  href="/privacy"
                  target="_blank"
                  className="text-xs font-medium text-coral hover:text-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:rounded"
                >
                  개인정보처리방침
                </a>
                에 동의합니다.
              </span>
            </div>

            <Button
              type="submit"
              variant="coral"
              disabled={isSubmitting || !agreedToTerms}
              className={cn(
                "relative h-12 w-full gap-2 overflow-hidden rounded-xl text-[15px] font-semibold transition-opacity duration-300",
                !agreedToTerms && "opacity-40",
              )}
            >
              {isSubmitting ? "가입 중..." : "무료로 시작하기"}
              {!isSubmitting && <ArrowIcon />}
              <span
                className="auth-animated pointer-events-none absolute inset-0 animate-[auth-shimmer_3s_ease-in-out_infinite]"
                style={{
                  background:
                    "linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.12) 50%, transparent 60%)",
                  backgroundSize: "200% 100%",
                }}
              />
            </Button>
          </form>

          <p className="mt-[22px] text-center text-[13px] font-light text-ink-muted">
            이미 계정이 있으신가요?{" "}
            <button
              type="button"
              className="auth-animated border-none bg-none cursor-pointer text-[13px] font-medium text-coral transition-all duration-200 hover:text-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:rounded"
              onClick={() => switchMode("login")}
            >
              로그인
            </button>
          </p>
        </div>
      )}

      {/* ── FORGOT ── */}
      {mode === "forgot" && (
        <div
          key={`forgot-${animKey}`}
          className="auth-animated animate-[auth-fade-in_0.35s_ease_both]"
        >
          <div className="mb-[26px] text-center">
            <h1 className="mb-1 font-serif text-[21px] font-bold tracking-[-0.3px] text-foreground">
              비밀번호 재설정
            </h1>
            <p className="text-[13px] font-light leading-[1.7] text-ink-muted">
              가입한 이메일 주소를 입력하시면
              <br />
              재설정 링크를 보내드립니다.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <FloatingInput
              icon={<MailIcon />}
              label="이메일 주소"
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />

            <div className="mt-1.5">
              <Button
                type="submit"
                variant="coral"
                disabled={isSubmitting}
                className="relative h-12 w-full gap-2 overflow-hidden rounded-xl text-[15px] font-semibold"
              >
                {isSubmitting ? "발송 중..." : "재설정 링크 보내기"}
                <span
                  className="auth-animated pointer-events-none absolute inset-0 animate-[auth-shimmer_3s_ease-in-out_infinite]"
                  style={{
                    background:
                      "linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.12) 50%, transparent 60%)",
                    backgroundSize: "200% 100%",
                  }}
                />
              </Button>
            </div>
          </form>

          <p className="mt-[22px] text-center text-[13px] font-light text-ink-muted">
            <button
              type="button"
              className="auth-animated border-none bg-none cursor-pointer text-[13px] font-medium text-coral transition-all duration-200 hover:text-coral-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:rounded"
              onClick={() => switchMode("login")}
            >
              &larr; 로그인으로 돌아가기
            </button>
          </p>
        </div>
      )}
    </div>
  );
}
