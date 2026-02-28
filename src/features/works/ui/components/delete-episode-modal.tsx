"use client";

import { useCallback, useState } from "react";
import { Trash2 } from "lucide-react";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { logger } from "@/core/utils/logger";

interface DeleteEpisodeModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<{
    success: boolean;
    error?: { message: string };
  }>;
}

export function DeleteEpisodeModal({ open, onClose, onConfirm }: DeleteEpisodeModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleConfirm = useCallback(async () => {
    setSubmitting(true);
    setErrorMessage("");
    try {
      const actionResult = await onConfirm();
      if (!actionResult.success) {
        setErrorMessage(actionResult.error?.message ?? "회차 삭제에 실패했습니다.");
      }
    } catch (error: unknown) {
      logger.error("works_ui.delete_episode_modal.confirm_failed", undefined, error);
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
    <Modal open={open} onClose={handleClose} maxWidth="sm" ariaLabel="회차 삭제">
      <div className="p-6 text-center">
        {/* Destructive action icon to reinforce the gravity of deletion */}
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-error/5 text-error">
          <Trash2 size={20} />
        </div>

        <h3 className="mb-2 text-base font-bold">회차를 삭제할까요?</h3>
        <p className="mb-5 text-sm leading-relaxed text-ink-muted">
          삭제된 회차는 복구할 수 없어요.
          <br />
          원고 내용도 함께 삭제됩니다.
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
            variant="destructive"
            onClick={handleConfirm}
            disabled={submitting}
            className="flex-1"
          >
            {submitting ? "삭제 중..." : "삭제"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
