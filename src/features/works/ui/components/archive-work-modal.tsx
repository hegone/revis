"use client";

import { useState, useCallback } from "react";
import { Archive } from "lucide-react";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { logger } from "@/core/utils/logger";

interface ArchiveWorkModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<{
    success: boolean;
    error?: { message: string };
  }>;
  workTitle: string;
}

export function ArchiveWorkModal({
  open,
  onClose,
  onConfirm,
  workTitle,
}: ArchiveWorkModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleConfirm = useCallback(async () => {
    setSubmitting(true);
    setErrorMessage("");
    try {
      const actionResult = await onConfirm();
      if (!actionResult.success) {
        setErrorMessage(actionResult.error?.message ?? "작품 보관에 실패했습니다.");
      }
    } catch (error: unknown) {
      logger.error("works_ui.archive_work_modal.confirm_failed", undefined, error);
      setErrorMessage("요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  }, [onConfirm]);

  const handleClose = useCallback(() => {
    if (submitting) return;
    setErrorMessage("");
    onClose();
  }, [submitting, onClose]);

  return (
    <Modal open={open} onClose={handleClose} maxWidth="sm" ariaLabel="작품 보관">
      <div className="p-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-warning/10 text-warning">
          <Archive size={24} />
        </div>
        <h3 className="mb-2 text-lg font-bold">작품 보관</h3>
        <p className="mb-1 text-sm text-ink-light">
          <span className="font-semibold">{workTitle}</span>을(를) 보관하시겠어요?
        </p>
        <p className="mb-6 text-xs text-ink-muted">
          보관된 작품은 목록에서 숨겨지지만 삭제되지 않습니다.
        </p>

        {/* Error */}
        {errorMessage && (
          <p className="mb-4 rounded-md bg-error/5 px-3 py-2 text-sm text-error">
            {errorMessage}
          </p>
        )}

        <div className="flex gap-2.5">
          <Button variant="outline" onClick={handleClose} className="flex-1">
            취소
          </Button>
          <Button
            variant="coral"
            onClick={handleConfirm}
            disabled={submitting}
            className="flex-[2]"
          >
            {submitting ? "보관 중..." : "보관하기"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
