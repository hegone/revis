import Link from "next/link";
import { notFound } from "next/navigation";
import { getEpisodeInputSchema } from "@/core/types/episode";

export const metadata = {
  title: "에디터 — Revis",
};

export default async function EditorPage({
  params,
}: {
  params: Promise<{ workId: string; episodeId: string }>;
}) {
  const { workId, episodeId } = await params;
  const parsedParams = getEpisodeInputSchema.safeParse({ workId, episodeId });
  if (!parsedParams.success) {
    notFound();
  }

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <p className="text-lg font-semibold text-ink">에디터 (준비 중)</p>
      <p className="text-sm text-ink-muted">
        Tiptap 에디터는 다음 이슈에서 구현됩니다.
      </p>
      <Link
        href={`/works/${parsedParams.data.workId}`}
        className="text-sm text-coral transition-colors hover:text-coral-dark"
      >
        회차 목록으로 돌아가기
      </Link>
    </main>
  );
}
