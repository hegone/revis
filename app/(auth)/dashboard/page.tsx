import type { Metadata } from "next";
import { requireAuth } from "@/core/auth/auth-session";

export const metadata: Metadata = {
  title: "대시보드 — Revis",
};

export default async function DashboardPage() {
  const authenticatedUser = await requireAuth({
    trustProxyHeaders: true,
  });

  return (
    <div className="mx-auto max-w-3xl p-8">
      <h1 className="font-serif text-2xl text-foreground">대시보드</h1>
      <p className="mt-2 text-ink-light">
        {authenticatedUser.email ?? "사용자"}님, 환영합니다.
      </p>
      <p className="mt-6 text-sm text-ink-muted">
        작품 관리, 에디터, 코덱스 등의 기능이 곧 추가됩니다.
      </p>
    </div>
  );
}
