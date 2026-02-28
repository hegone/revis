"use client";

import { useState, useCallback } from "react";
import { X } from "lucide-react";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { FloatingInput } from "@/core/ui/floating-input";
import { logger } from "@/core/utils/logger";

interface CreateEpisodeModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (title: string) => Promise<{
    success: boolean;
    error?: { message: string };
  }>;
  nextEpisodeNumber: number;
}

export function CreateEpisodeModal({
  open,
  onClose,
  onSubmit,
  nextEpisodeNumber,
}: CreateEpisodeModalProps) {
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = useCallback(async () => {
    setSubmitting(true);
    setErrorMessage("");
    try {
      const actionResult = await onSubmit(title.trim());
      if (actionResult.success) {
        setTitle("");
      } else {
        setErrorMessage(actionResult.error?.message ?? "회차 생성에 실패했습니다.");
      }
    } catch (error: unknown) {
      logger.error("works_ui.create_episode_modal.submit_failed", undefined, error);
      setErrorMessage("요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  }, [title, onSubmit]);

  const handleClose = useCallback(() => {
    if (submitting) return;
    onClose();
    setTitle("");
    setErrorMessage("");
  }, [submitting, onClose]);

  return (
    <Modal open={open} onClose={handleClose} maxWidth="sm" ariaLabel="새 회차">
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-5">
        <h2 className="text-lg font-bold">새 회차</h2>
        <button
          onClick={handleClose}
          aria-label="닫기"
          className="rounded-md p-1 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-6">
        {/* Episode number badge */}
        <div className="mb-2">
          <span className="rounded-md bg-coral-light px-2 py-0.5 font-mono text-xs font-semibold text-coral">
            {nextEpisodeNumber}화
          </span>
        </div>

        {/* Title input */}
        <div className="mb-1">
          <FloatingInput
            label="회차 제목"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !submitting) {
                e.preventDefault();
                handleSubmit();
              }
            }}
          />
        </div>
        <p className="mb-5 text-xs text-ink-muted">
          비워두면 회차 번호로 저장됩니다
        </p>

        {/* Error */}
        {errorMessage && (
          <p className="mb-4 rounded-md bg-error/5 px-3 py-2 text-sm text-error">
            {errorMessage}
          </p>
        )}

        {/* Action buttons */}
        <div className="flex gap-2.5">
          <Button variant="outline" onClick={handleClose} className="flex-1">
            취소
          </Button>
          <Button
            variant="coral"
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-[2]"
          >
            {submitting ? "만드는 중..." : "만들고 에디터 열기"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
