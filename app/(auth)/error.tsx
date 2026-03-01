"use client";

import { useEffect } from "react";
import { logger } from "@/core/utils/logger";

export default function AuthError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("auth_error_boundary.caught", { digest: error.digest }, error);
  }, [error]);

  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full text-xl"
          style={{ background: "var(--coral-light)", color: "var(--coral)" }}
        >
          !
        </div>
        <h2 className="text-lg font-semibold">문제가 발생했습니다</h2>
        <p className="text-sm text-ink-muted">
          {error.message || "요청을 처리하는 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요."}
        </p>
        <button
          type="button"
          onClick={reset}
          className="rounded-[8px] bg-coral px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          다시 시도
        </button>
      </div>
    </div>
  );
}
