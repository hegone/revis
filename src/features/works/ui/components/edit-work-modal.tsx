"use client";

import { useState, useCallback } from "react";
import { X } from "lucide-react";
import type { Work } from "@/core/types/work";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { FloatingInput } from "@/core/ui/floating-input";
import { ChipGroup } from "@/core/ui/chip-group";
import { logger } from "@/core/utils/logger";
import { updateWorkAction } from "@/features/works/actions";
import { GENRE_PRESETS, PLATFORM_OPTIONS } from "@/features/works/ui/constants";

interface EditWorkModalProps {
  open: boolean;
  onClose: () => void;
  onUpdated: (work: Work) => void;
  work: Work;
}

export function EditWorkModal({ open, onClose, onUpdated, work }: EditWorkModalProps) {
  const [title, setTitle] = useState(work.title);
  const [genres, setGenres] = useState<string[]>(
    work.genre ? work.genre.split(",").map((g) => g.trim()) : [],
  );
  const [platforms, setPlatforms] = useState<string[]>(
    work.platform ? work.platform.split(",").map((p) => p.trim()) : [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const canSubmit = title.trim().length > 0 && genres.length > 0 && !submitting;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    setSubmitting(true);
    setErrorMessage("");

    const filteredPlatforms = platforms.filter((p) => p !== "none");
    const platformValue = filteredPlatforms.length > 0
      ? filteredPlatforms.join(",")
      : "";

    try {
      const actionResult = await updateWorkAction({
        workId: work.id,
        title: title.trim(),
        genre: genres.join(","),
        platform: platformValue,
      });

      if (actionResult.success) {
        onUpdated(actionResult.data.work);
        onClose();
      } else {
        setErrorMessage(actionResult.error.message);
      }
    } catch (error: unknown) {
      logger.error("works_ui.edit_work_modal.submit_failed", { workId: work.id }, error);
      setErrorMessage("요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, title, genres, platforms, work.id, onUpdated, onClose]);

  const handleClose = useCallback(() => {
    if (submitting) return;
    onClose();
  }, [submitting, onClose]);

  return (
    <Modal open={open} onClose={handleClose} maxWidth="md" ariaLabel="작품 정보 수정">
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-5">
        <h2 className="text-lg font-bold">작품 정보 수정</h2>
        <button
          onClick={handleClose}
          aria-label="닫기"
          className="rounded-md p-1 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-6">
        {/* Title */}
        <div className="mb-5">
          <FloatingInput
            label="작품 제목"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && canSubmit) {
                e.preventDefault();
                handleSubmit();
              }
            }}
          />
        </div>

        {/* Genre (multi-select) */}
        <div className="mb-5">
          <label className="mb-2 block text-xs font-semibold text-ink-light">
            장르 <span className="font-light text-ink-muted">(복수 선택 가능)</span>
          </label>
          <ChipGroup
            multiple
            options={GENRE_PRESETS.map((g) => ({
              value: g.value,
              label: g.label,
              dotColor: g.dotColor,
            }))}
            value={genres}
            onChange={setGenres}
            columns={4}
          />
        </div>

        {/* Platform (multi-select) */}
        <div className="mb-6">
          <label className="mb-2 block text-xs font-semibold text-ink-light">
            연재 플랫폼 <span className="font-light text-ink-muted">(복수 선택 가능)</span>
          </label>
          <ChipGroup
            multiple
            options={PLATFORM_OPTIONS.filter((p) => p.value !== "none").map((p) => ({
              value: p.value,
              label: p.label,
            }))}
            value={platforms}
            onChange={setPlatforms}
            columns={3}
          />
        </div>

        {/* Error */}
        {errorMessage && (
          <p className="mb-4 rounded-md bg-error/5 px-3 py-2 text-sm text-error">{errorMessage}</p>
        )}

        {/* Submit */}
        <Button
          variant={canSubmit ? "coral" : "secondary"}
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="w-full"
        >
          {submitting ? "수정 중..." : "수정하기"}
        </Button>
      </div>
    </Modal>
  );
}
