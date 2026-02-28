"use client";

import { useState, useCallback, useRef, useEffect } from "react";

interface UseResizableOptions {
  /** Default width in px */
  defaultWidth: number;
  /** Minimum width in px */
  minWidth: number;
  /** Maximum width in px */
  maxWidth: number;
  /** Drag direction: "left" means the handle is on the right edge of a left panel */
  direction: "left" | "right";
  /** Whether the resize handle is enabled */
  enabled?: boolean;
}

interface UseResizableReturn {
  width: number;
  isDragging: boolean;
  handleProps: {
    onMouseDown: (event: React.MouseEvent) => void;
    onKeyDown: (event: React.KeyboardEvent) => void;
    role: "separator";
    "aria-orientation": "vertical";
    "aria-valuenow": number;
    "aria-valuemin": number;
    "aria-valuemax": number;
    tabIndex: number;
  };
  setWidth: (width: number) => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const KEYBOARD_STEP = 10;

export function useResizable({
  defaultWidth,
  minWidth,
  maxWidth,
  direction,
  enabled = true,
}: UseResizableOptions): UseResizableReturn {
  const [width, setWidthState] = useState(defaultWidth);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ startX: 0, startWidth: 0 });
  const rafRef = useRef<number>(0);

  const setWidth = useCallback(
    (newWidth: number) => {
      setWidthState(clamp(newWidth, minWidth, maxWidth));
    },
    [minWidth, maxWidth],
  );

  // Attach/detach document listeners during drag
  useEffect(() => {
    if (!isDragging) return;

    function handleMouseMove(event: MouseEvent) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const { startX, startWidth } = dragStartRef.current;
        const delta = event.clientX - startX;
        const newWidth =
          direction === "left" ? startWidth + delta : startWidth - delta;
        setWidthState(clamp(newWidth, minWidth, maxWidth));
      });
    }

    function handleMouseUp() {
      cancelAnimationFrame(rafRef.current);
      setIsDragging(false);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    }

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);

    return () => {
      cancelAnimationFrame(rafRef.current);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, direction, minWidth, maxWidth]);

  const onMouseDown = useCallback(
    (event: React.MouseEvent) => {
      if (!enabled) return;
      event.preventDefault();
      dragStartRef.current = { startX: event.clientX, startWidth: width };
      setIsDragging(true);
    },
    [enabled, width],
  );

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (!enabled) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setWidth(
          direction === "left"
            ? width - KEYBOARD_STEP
            : width + KEYBOARD_STEP,
        );
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setWidth(
          direction === "left"
            ? width + KEYBOARD_STEP
            : width - KEYBOARD_STEP,
        );
      }
    },
    [enabled, width, direction, setWidth],
  );

  const handleProps = {
    onMouseDown,
    onKeyDown,
    role: "separator" as const,
    "aria-orientation": "vertical" as const,
    "aria-valuenow": width,
    "aria-valuemin": minWidth,
    "aria-valuemax": maxWidth,
    tabIndex: enabled ? 0 : -1,
  };

  return { width, isDragging, handleProps, setWidth };
}
