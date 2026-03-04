"use client";

import type { Work } from "@/core/types/work";
import { updateWorkAction } from "@/features/works/actions";
import { WorkFormModal } from "@/features/works/ui/components/work-form-modal";

interface EditWorkModalProps {
  open: boolean;
  onClose: () => void;
  onUpdated: (work: Work) => void;
  work: Work;
}

export function EditWorkModal({ open, onClose, onUpdated, work }: EditWorkModalProps) {
  return (
    <WorkFormModal
      mode="edit"
      open={open}
      onClose={onClose}
      work={work}
      onSubmit={({ title, genre, platform }) =>
        updateWorkAction({
          workId: work.id,
          title,
          genre,
          platform,
        })}
      onSuccess={(updatedWork) => {
        onUpdated(updatedWork);
        onClose();
      }}
    />
  );
}
