"use client";

import { useState, useCallback } from "react";
import { X } from "lucide-react";
import type { Work } from "@/core/types/work";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { FloatingInput } from "@/core/ui/floating-input";
import { ChipGroup } from "@/core/ui/chip-group";
import { logger } from "@/core/utils/logger";
import { createWorkAction } from "@/features/works/actions";
import { GENRE_PRESETS, PLATFORM_OPTIONS } from "@/features/works/ui/constants";

interface CreateWorkModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (work: Work) => void;
}

export function CreateWorkModal({ open, onClose, onCreated }: CreateWorkModalProps) {
  const [title, setTitle] = useState("");
  const [genres, setGenres] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const canSubmit = title.trim().length > 0 && genres.length > 0 && !submitting;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    setSubmitting(true);
    setErrorMessage("");

    const platformValue =
      platforms.filter((p) => p !== "none").join(",") || undefined;

    try {
      const actionResult = await createWorkAction({
        title: title.trim(),
        genre: genres.join(","),
        platform: platformValue,
      });

      if (actionResult.success) {
        onCreated(actionResult.data.work);
        setTitle("");
        setGenres([]);
        setPlatforms([]);
      } else {
        setErrorMessage(actionResult.error.message);
      }
    } catch (error: unknown) {
      logger.error("works_ui.create_work_modal.submit_failed", undefined, error);
      setErrorMessage("요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, title, genres, platforms, onCreated]);

  const handleClose = useCallback(() => {
    if (submitting) return;
    onClose();
    setTitle("");
    setGenres([]);
    setPlatforms([]);
    setErrorMessage("");
  }, [submitting, onClose]);

  return (
    <Modal open={open} onClose={handleClose} maxWidth="md" ariaLabel="새 작품 만들기">
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-5">
        <h2 className="text-lg font-bold">새 작품 만들기</h2>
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
          {submitting ? "만드는 중..." : "작품 만들기"}
        </Button>

        <p className="mt-3 text-center text-xs text-ink-muted">
          작품 정보는 나중에 언제든 수정할 수 있어요.
        </p>
      </div>
    </Modal>
  );
}
