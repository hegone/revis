"use client";

import { useState, useCallback } from "react";
import { AlertTriangle } from "lucide-react";
import type { CodexEntry } from "@/core/types/codex";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { useToast } from "@/core/ui/toast";
import { getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { deleteCodexEntryAction } from "@/features/codex/actions";

interface CodexDeleteModalProps {
  open: boolean;
  onClose: () => void;
  onDeleted: (entryId: string) => void;
  entry: CodexEntry | null;
  workId: string;
  changelogCount: number;
}

export function CodexDeleteModal({
  open,
  onClose,
  onDeleted,
  entry,
  workId,
  changelogCount,
}: CodexDeleteModalProps) {
  const { addToast } = useToast();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = useCallback(async () => {
    if (!entry) return;

    setDeleting(true);
    const actionResult = await deleteCodexEntryAction({
      workId,
      entryId: entry.id,
    });
    setDeleting(false);

    if (actionResult.success) {
      addToast("설정이 삭제되었습니다.", "success");
      onDeleted(entry.id);
      onClose();
    } else {
      addToast(actionResult.error.message, "error");
    }
  }, [entry, workId, addToast, onDeleted, onClose]);

  if (!entry) return null;

  return (
    <Modal open={open} onClose={onClose} maxWidth="sm" ariaLabel="설정 삭제 확인">
      <div className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <AlertTriangle size={20} className="text-error" />
          <h2 className="text-lg font-bold text-ink">설정 삭제</h2>
        </div>

        <p className="mb-3 text-sm text-ink-light">
          <span className="font-semibold text-ink">{entry.name}</span>
          <span className="text-ink-muted"> ({getCategoryLabel(entry.category)})</span>
          을(를) 삭제하시겠습니까?
        </p>

        {/* Impact display */}
        <div className="mb-4 rounded-lg bg-error/5 border border-error/20 p-3 text-sm">
          <p className="mb-2 font-medium text-error">삭제 시 영향받는 항목:</p>
          <ul className="space-y-1 text-ink-light">
            <li>· 변경 이력 {changelogCount}건</li>
            <li>· 임베딩 및 검색 인덱스</li>
          </ul>
          <p className="mt-2 text-xs font-medium text-error">
            이 작업은 되돌릴 수 없습니다.
          </p>
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose} disabled={deleting}>
            취소
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? "삭제 중…" : "삭제"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
