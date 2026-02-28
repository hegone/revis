"use client";

import { useState, useCallback } from "react";
import { Archive } from "lucide-react";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";

interface ArchiveWorkModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => Promise<{ success: boolean }>;
  workTitle: string;
}

export function ArchiveWorkModal({
  open,
  onClose,
  onConfirm,
  workTitle,
}: ArchiveWorkModalProps) {
  const [submitting, setSubmitting] = useState(false);

  const handleConfirm = useCallback(async () => {
    setSubmitting(true);
    try {
      await onConfirm();
    } finally {
      setSubmitting(false);
    }
  }, [onConfirm]);

  return (
    <Modal open={open} onClose={onClose} maxWidth="sm">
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
        <div className="flex gap-2.5">
          <Button variant="outline" onClick={onClose} className="flex-1">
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
