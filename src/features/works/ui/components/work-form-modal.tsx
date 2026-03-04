"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import type { ActionResult } from "@/core/types/api-error";
import type { Work } from "@/core/types/work";
import { Button } from "@/core/ui/button";
import { ChipGroup } from "@/core/ui/chip-group";
import { FloatingInput } from "@/core/ui/floating-input";
import { Modal } from "@/core/ui/modal";
import { logger } from "@/core/utils/logger";
import { GENRE_PRESETS, PLATFORM_OPTIONS } from "@/features/works/ui/constants";

type WorkFormMode = "create" | "edit";

type WorkFormSubmitInput = {
  title: string;
  genre: string;
  platform: string;
};

interface WorkFormModalBaseProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: WorkFormSubmitInput) => Promise<ActionResult<{ work: Work }>>;
  onSuccess: (work: Work) => void;
}

type WorkFormModalProps =
  | (WorkFormModalBaseProps & { mode: "create"; work?: never })
  | (WorkFormModalBaseProps & { mode: "edit"; work: Work });

const WORK_FORM_MODAL_COPY: Record<
  WorkFormMode,
  {
    ariaLabel: string;
    title: string;
    submitLabel: string;
    submittingLabel: string;
    helperText?: string;
  }
> = {
  create: {
    ariaLabel: "새 작품 만들기",
    title: "새 작품 만들기",
    submitLabel: "작품 만들기",
    submittingLabel: "만드는 중...",
    helperText: "작품 정보는 나중에 언제든 수정할 수 있어요.",
  },
  edit: {
    ariaLabel: "작품 정보 수정",
    title: "작품 정보 수정",
    submitLabel: "수정하기",
    submittingLabel: "수정 중...",
  },
};

export function WorkFormModal(props: WorkFormModalProps) {
  const { mode, open, onClose, onSubmit, onSuccess } = props;
  const copy = WORK_FORM_MODAL_COPY[mode];
  const initialValues = useMemo(() => {
    if (mode === "edit") {
      return {
        title: props.work.title,
        genres: props.work.genre
          ? props.work.genre.split(",").map((g) => g.trim()).filter((g) => g.length > 0)
          : [],
        platforms: props.work.platform
          ? props.work.platform.split(",").map((p) => p.trim()).filter((p) => p.length > 0)
          : [],
      };
    }

    return {
      title: "",
      genres: [] as string[],
      platforms: [] as string[],
    };
  }, [mode, props.work]);

  const [title, setTitle] = useState(initialValues.title);
  const [genres, setGenres] = useState<string[]>(initialValues.genres);
  const [platforms, setPlatforms] = useState<string[]>(initialValues.platforms);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const previousOpenRef = useRef(open);

  useEffect(() => {
    const opening = open && !previousOpenRef.current;
    previousOpenRef.current = open;

    if (!opening) return;

    setTitle(initialValues.title);
    setGenres(initialValues.genres);
    setPlatforms(initialValues.platforms);
    setErrorMessage("");
  }, [open, initialValues]);

  const canSubmit = title.trim().length > 0 && genres.length > 0 && !submitting;
  const editWorkId = mode === "edit" ? props.work.id : undefined;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return;

    setSubmitting(true);
    setErrorMessage("");

    const filteredPlatforms = platforms.filter((platform) => platform !== "none");

    try {
      const actionResult = await onSubmit({
        title: title.trim(),
        genre: genres.join(","),
        platform: filteredPlatforms.join(","),
      });

      if (actionResult.success) {
        onSuccess(actionResult.data.work);
      } else {
        setErrorMessage(actionResult.error.message);
      }
    } catch (error: unknown) {
      const logContext = editWorkId ? { workId: editWorkId } : undefined;
      logger.error(`works_ui.${mode}_work_modal.submit_failed`, logContext, error);
      setErrorMessage("요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setSubmitting(false);
    }
  }, [canSubmit, editWorkId, mode, onSubmit, onSuccess, platforms, title, genres]);

  const handleClose = useCallback(() => {
    if (submitting) return;

    onClose();
    setTitle(initialValues.title);
    setGenres(initialValues.genres);
    setPlatforms(initialValues.platforms);
    setErrorMessage("");
  }, [initialValues, onClose, submitting]);

  return (
    <Modal open={open} onClose={handleClose} maxWidth="md" ariaLabel={copy.ariaLabel}>
      <div className="flex items-center justify-between px-6 pt-5">
        <h2 className="text-lg font-bold">{copy.title}</h2>
        <button
          onClick={handleClose}
          aria-label="닫기"
          className="rounded-md p-1 text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
        >
          <X size={18} />
        </button>
      </div>

      <div className="p-6">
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

        <div className="mb-5">
          <label className="mb-2 block text-xs font-semibold text-ink-light">
            장르 <span className="font-light text-ink-muted">(복수 선택 가능)</span>
          </label>
          <ChipGroup
            multiple
            options={GENRE_PRESETS.map((genrePreset) => ({
              value: genrePreset.value,
              label: genrePreset.label,
              dotColor: genrePreset.dotColor,
            }))}
            value={genres}
            onChange={setGenres}
            columns={4}
          />
        </div>

        <div className="mb-6">
          <label className="mb-2 block text-xs font-semibold text-ink-light">
            연재 플랫폼 <span className="font-light text-ink-muted">(복수 선택 가능)</span>
          </label>
          <ChipGroup
            multiple
            options={PLATFORM_OPTIONS.filter((platformOption) => platformOption.value !== "none").map((platformOption) => ({
              value: platformOption.value,
              label: platformOption.label,
            }))}
            value={platforms}
            onChange={setPlatforms}
            columns={3}
          />
        </div>

        {errorMessage && (
          <p className="mb-4 rounded-md bg-error/5 px-3 py-2 text-sm text-error">{errorMessage}</p>
        )}

        <Button
          variant={canSubmit ? "coral" : "secondary"}
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="w-full"
        >
          {submitting ? copy.submittingLabel : copy.submitLabel}
        </Button>

        {copy.helperText ? (
          <p className="mt-3 text-center text-xs text-ink-muted">{copy.helperText}</p>
        ) : null}
      </div>
    </Modal>
  );
}
