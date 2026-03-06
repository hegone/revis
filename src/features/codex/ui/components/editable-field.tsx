"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/core/utils/cn";

// ─── EditableText ───────────────────────────────────────────────────

interface EditableTextProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  as?: "h1" | "h2" | "span" | "p";
}

export function EditableText({
  value,
  onChange,
  placeholder = "클릭하여 입력...",
  className,
  inputClassName,
  as: Tag = "span",
}: EditableTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const [prevValue, setPrevValue] = useState(value);

  // Sync draft with prop changes during render (React-recommended pattern)
  if (prevValue !== value) {
    setPrevValue(value);
    if (!editing) {
      setDraft(value);
    }
  }

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = useCallback(() => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onChange(trimmed);
    }
  }, [draft, value, onChange]);

  const revert = useCallback(() => {
    setDraft(value);
    setEditing(false);
  }, [value]);

  const enterEditMode = useCallback(() => {
    setDraft(value);
    setEditing(true);
  }, [value]);

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
          if (e.key === "Escape") {
            e.preventDefault();
            revert();
          }
        }}
        className={cn(
          "w-full rounded-md border border-border bg-surface px-2 py-1 text-ink focus:border-coral focus:outline-none",
          inputClassName,
        )}
      />
    );
  }

  return (
    <Tag
      role="button"
      tabIndex={0}
      onClick={enterEditMode}
      onKeyDown={(e: React.KeyboardEvent) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          enterEditMode();
        }
      }}
      className={cn(
        "cursor-text rounded-md px-2 py-1 transition-colors duration-150 hover:bg-bg-alt hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50",
        !value && "text-ink-muted italic",
        className,
      )}
    >
      {value || placeholder}
    </Tag>
  );
}

// ─── EditableTextarea ───────────────────────────────────────────────

interface EditableTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  rows?: number;
}

export function EditableTextarea({
  value,
  onChange,
  placeholder = "클릭하여 입력...",
  className,
  rows = 3,
}: EditableTextareaProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [prevValue, setPrevValue] = useState(value);

  // Sync draft with prop changes during render (React-recommended pattern)
  if (prevValue !== value) {
    setPrevValue(value);
    if (!editing) {
      setDraft(value);
    }
  }

  useEffect(() => {
    if (editing) {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.style.height = "auto";
        el.style.height = `${el.scrollHeight}px`;
      }
    }
  }, [editing]);

  const commit = useCallback(() => {
    setEditing(false);
    const trimmed = draft.trim();
    if (trimmed !== value) {
      onChange(trimmed);
    }
  }, [draft, value, onChange]);

  const revert = useCallback(() => {
    setDraft(value);
    setEditing(false);
  }, [value]);

  const enterEditMode = useCallback(() => {
    setDraft(value);
    setEditing(true);
  }, [value]);

  if (editing) {
    return (
      <textarea
        ref={textareaRef}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          // Auto-resize
          e.target.style.height = "auto";
          e.target.style.height = `${e.target.scrollHeight}px`;
        }}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            revert();
          }
        }}
        rows={rows}
        className={cn(
          "w-full resize-none rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm leading-relaxed text-ink focus:border-coral focus:outline-none",
          className,
        )}
      />
    );
  }

  return (
    <p
      role="button"
      tabIndex={0}
      onClick={enterEditMode}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          enterEditMode();
        }
      }}
      className={cn(
        "cursor-text whitespace-pre-wrap rounded-md px-2.5 py-1.5 text-sm leading-relaxed text-ink-light transition-colors duration-150 hover:bg-bg-alt hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50",
        !value && "text-ink-muted italic",
        className,
      )}
    >
      {value || placeholder}
    </p>
  );
}

// ─── EditableSelect ─────────────────────────────────────────────────

interface SelectOption {
  value: string;
  label: string;
}

interface EditableSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  className?: string;
  /** Custom trigger content — receives the current label. When provided, replaces the default text button. */
  renderTrigger?: (label: string) => React.ReactNode;
}

export function EditableSelect({
  value,
  options,
  onChange,
  className,
  renderTrigger,
}: EditableSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const currentLabel = options.find((o) => o.value === value)?.label ?? value;

  return (
    <div ref={containerRef} className={cn("relative inline-block", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50",
          !renderTrigger && "rounded-md px-2 py-0.5 text-sm font-medium hover:bg-bg-alt",
          renderTrigger && "cursor-pointer rounded-md hover:opacity-80",
        )}
      >
        {renderTrigger ? renderTrigger(currentLabel) : (
          <>
            <span>{currentLabel}</span>
            <span aria-hidden="true"> ▾</span>
          </>
        )}
      </button>
      {open && (
        <div role="listbox" className="absolute left-0 top-full z-20 mt-1 min-w-[120px] rounded-lg border border-border bg-surface py-1 shadow-md">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={cn(
                "flex w-full px-3 py-1.5 text-left text-sm transition-colors duration-150 hover:bg-bg-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-inset",
                option.value === value && "bg-coral-light font-medium text-coral",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
