import type { Metadata } from "next";
import { requireAuthWithClient } from "@/core/auth/auth-session";
import { listWorksForUser } from "@/features/works/services/works-service";
import { CodexWorkSelector } from "@/features/codex/ui/components/codex-work-selector";

export const metadata: Metadata = {
  title: "코덱스 — 작품 선택 — Revis",
};

export default async function CodexIndexPage() {
  const { user, supabaseClient } = await requireAuthWithClient({
    trustProxyHeaders: true,
  });
  const serviceContext = { supabaseClient, user };

  const worksResult = await listWorksForUser(
    { includeArchived: false },
    serviceContext,
  );

  if (!worksResult.success) {
    throw new Error("작품 목록을 불러오지 못했습니다.");
  }

  return <CodexWorkSelector works={worksResult.data.works} />;
}
