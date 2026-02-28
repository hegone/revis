"use client";

import type { Work } from "@/core/types/work";

interface CreateWorkModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (work: Work) => void;
}

export function CreateWorkModal({ open }: CreateWorkModalProps) {
  if (!open) return null;
  return <div>CreateWorkModal placeholder</div>;
}
