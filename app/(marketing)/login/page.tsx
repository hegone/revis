import type { Metadata } from "next";
import Link from "next/link";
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
        <div className="mb-8 text-center">
          <h1 className="font-display text-3xl tracking-tight text-foreground">Revis</h1>
          <p className="mt-2 text-sm text-ink-light">작가의 서재에 오신 것을 환영합니다</p>
        </div>

        {error && <LoginErrorAlert errorCode={error} />}

        <SocialLoginButtons redirectPath={redirectPath} />

        <p className="mt-6 text-center text-xs leading-relaxed text-ink-muted">
          로그인 시{" "}
          <Link href="/terms" className="underline hover:text-foreground">이용약관</Link>{" "}
          및{" "}
          <Link href="/privacy" className="underline hover:text-foreground">개인정보처리방침</Link>
          에 동의합니다.
        </p>

        <p className="mt-4 text-center text-xs text-ink-muted">
          <Link href="/" className="transition-colors hover:text-foreground">← 홈으로 돌아가기</Link>
        </p>
      </div>
    </div>
  );
}
