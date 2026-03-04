"use client";

import type { Work } from "@/core/types/work";
import { createWorkAction } from "@/features/works/actions";
import { WorkFormModal } from "@/features/works/ui/components/work-form-modal";

interface CreateWorkModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (work: Work) => void;
}

export function CreateWorkModal({ open, onClose, onCreated }: CreateWorkModalProps) {
  return (
    <WorkFormModal
      mode="create"
      open={open}
      onClose={onClose}
      onSubmit={({ title, genre, platform }) =>
        createWorkAction({
          title,
          genre,
          platform: platform.length > 0 ? platform : undefined,
        })}
      onSuccess={onCreated}
    />
  );
}
