"use client";

import { Trash2 } from "lucide-react";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";

interface DeleteEpisodeModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteEpisodeModal({ open, onClose, onConfirm }: DeleteEpisodeModalProps) {
  return (
    <Modal open={open} onClose={onClose} maxWidth="sm">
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

        <div className="flex gap-2.5">
          <Button variant="outline" onClick={onClose} className="flex-1">
            취소
          </Button>
          <Button
            variant="coral"
            onClick={onConfirm}
            className="flex-1 bg-error hover:bg-error/90"
          >
            삭제
          </Button>
        </div>
      </div>
    </Modal>
  );
}
