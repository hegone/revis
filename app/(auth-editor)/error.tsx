"use client";

import { useEffect } from "react";
import Link from "next/link";
import { logger } from "@/core/utils/logger";

export default function EditorError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("editor_error_boundary.caught", { digest: error.digest }, error);
  }, [error]);

  return (
    <div className="flex h-screen items-center justify-center bg-bg">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full text-xl"
          style={{ background: "var(--coral-light)", color: "var(--coral)" }}
        >
          !
        </div>
        <h2 className="text-lg font-semibold">에디터를 불러올 수 없습니다</h2>
        <p className="text-sm text-ink-muted">
          {error.message || "요청을 처리하는 중 오류가 발생했습니다."}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-[8px] bg-coral px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          >
            다시 시도
          </button>
          <Link
            href="/works"
            className="rounded-[8px] border border-border px-4 py-2 text-sm font-semibold text-ink-light transition-colors hover:bg-bg-alt"
          >
            작품 목록으로
          </Link>
        </div>
      </div>
    </div>
  );
}
