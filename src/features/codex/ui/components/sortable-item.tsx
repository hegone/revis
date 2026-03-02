"use client";

import { useRef, useCallback, useEffect } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { cn } from "@/core/utils/cn";

interface SortableItemProps {
  id: string;
  children: React.ReactNode;
  className?: string;
}

export function SortableItem({ id, children, className }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  // Track whether a drag just happened to prevent click-through to Links
  const wasDraggingRef = useRef(false);

  useEffect(() => {
    if (isDragging) {
      wasDraggingRef.current = true;
    }
  }, [isDragging]);

  const handleClickCapture = useCallback((event: React.MouseEvent) => {
    if (wasDraggingRef.current) {
      event.preventDefault();
      event.stopPropagation();
      wasDraggingRef.current = false;
    }
  }, []);

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "h-full cursor-grab active:cursor-grabbing",
        isDragging && "relative z-10 opacity-60 scale-[1.02] shadow-lg rounded-xl",
        className,
      )}
      onClickCapture={handleClickCapture}
      {...attributes}
      {...listeners}
    >
      {children}
    </div>
  );
}
