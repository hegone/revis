"use client";

import { useEffect, useCallback, useRef } from "react";
import { cn } from "@/core/utils/cn";
import { useSidebarOptional } from "@/core/ui/layout/sidebar-context";

let nextModalInstanceId = 1;
const modalStack: number[] = [];

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl";
  className?: string;
  ariaLabel?: string;
  /** Center modal relative to the editor writing area using CSS custom properties
   *  (--modal-offset-left, --modal-offset-right) set by EditorPageContent. */
  editorCentered?: boolean;
}

const MAX_WIDTH_MAP: Record<NonNullable<ModalProps["maxWidth"]>, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
};

export function Modal({
  open,
  onClose,
  children,
  maxWidth = "md",
  className,
  ariaLabel,
  editorCentered = false,
}: ModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);
  const modalInstanceIdRef = useRef<number>(0);
  if (modalInstanceIdRef.current === 0) {
    modalInstanceIdRef.current = nextModalInstanceId++;
  }

  const getFocusableElements = useCallback((): HTMLElement[] => {
    const dialog = dialogRef.current;
    if (!dialog) return [];

    const candidates = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])',
      ),
    );

    return candidates.filter((candidate) => {
      if (candidate.getAttribute("aria-hidden") === "true") return false;
      if (candidate.hasAttribute("disabled")) return false;
      return true;
    });
  }, []);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // Only the top-most (most recently opened) modal should handle keyboard events.
      if (modalStack[modalStack.length - 1] !== modalInstanceIdRef.current) return;

      if (event.key === "Escape") {
        onClose();
        return;
      }

      if (event.key !== "Tab") return;

      const focusables = getFocusableElements();
      if (focusables.length === 0) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const activeElement = document.activeElement;

      if (event.shiftKey) {
        if (activeElement === first) {
          event.preventDefault();
          last.focus();
        }
        return;
      }

      if (activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    },
    [onClose, getFocusableElements],
  );

  useEffect(() => {
    if (!open) return;

    modalStack.push(modalInstanceIdRef.current);
    previousActiveElementRef.current = document.activeElement as HTMLElement | null;
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    const focusables = getFocusableElements();
    const initialFocusTarget = focusables[0] ?? dialogRef.current;
    initialFocusTarget?.focus();

    return () => {
      document.removeEventListener("keydown", handleKeyDown);

      const stackIndex = modalStack.lastIndexOf(modalInstanceIdRef.current);
      if (stackIndex !== -1) modalStack.splice(stackIndex, 1);

      if (modalStack.length === 0) {
        document.body.style.overflow = "";
      }
      previousActiveElementRef.current?.focus?.();
    };
  }, [open, handleKeyDown, getFocusableElements]);

  // Offset modal centering to account for sidebar — safe outside SidebarProvider
  const sidebar = useSidebarOptional();
  const sidebarCollapsed = sidebar?.collapsed ?? false;

  if (!open) return null;

  return (
    <div
      data-testid="modal-backdrop"
      ref={overlayRef}
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-[2px] animate-fade-in transition-[padding] duration-300",
        !editorCentered && (sidebarCollapsed ? "md:pl-[68px]" : "md:pl-[230px]"),
      )}
      style={editorCentered ? {
        paddingLeft: "var(--modal-offset-left, 0px)",
        paddingRight: "var(--modal-offset-right, 0px)",
      } : undefined}
      onClick={(event) => {
        if (event.target === overlayRef.current) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className={cn(
          "w-full rounded-xl border border-border bg-surface shadow-2xl animate-dialog-in",
          MAX_WIDTH_MAP[maxWidth],
          className,
        )}
        tabIndex={-1}
        ref={dialogRef}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
