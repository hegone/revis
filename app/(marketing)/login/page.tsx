import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUserOrNull } from "@/core/auth/auth-session";
import { AuthBackground } from "@/features/auth/ui/components/auth-background";
import { AuthCard } from "@/features/auth/ui/components/auth-card";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "로그인 — Revis",
  description: "Revis에 로그인하여 작품 관리를 시작하세요.",
};

interface LoginPageProps {
  searchParams: Promise<{
    next?: string | string[];
    error?: string | string[];
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const authenticatedUser = await getAuthUserOrNull();

  if (authenticatedUser) {
    redirect("/dashboard");
  }

  const { next, error } = await searchParams;
  const nextParam = Array.isArray(next) ? next[0] : next;
  const errorParam = Array.isArray(error) ? error[0] : error;
  const redirectPath =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/dashboard";

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-5 py-10">
      <AuthBackground />
      <AuthCard redirectPath={redirectPath} errorCode={errorParam} />

      <div className="absolute bottom-5 left-0 right-0 z-10 text-center text-[11px] text-ink-muted">
        &copy; 2026 Revis &middot;{" "}
        <span className="font-mono text-[10px] tracking-[1px]">
          Revision + Vision
        </span>
      </div>
    </div>
  );
}
