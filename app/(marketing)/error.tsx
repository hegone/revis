"use client";

import { useEffect } from "react";
import { logger } from "@/core/utils/logger";

export default function MarketingError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("marketing.error_boundary", { digest: error.digest }, error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <h2 className="text-lg font-semibold text-ink">페이지를 불러올 수 없습니다</h2>
      <p className="text-sm text-ink-muted">잠시 후 다시 시도해주세요.</p>
      <button
        type="button"
        onClick={reset}
        className="rounded-lg bg-coral px-5 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
      >
        다시 시도
      </button>
    </div>
  );
}
