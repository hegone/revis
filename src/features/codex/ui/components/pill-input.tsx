"use client";

import { useState, useCallback, useRef, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { cn } from "@/core/utils/cn";

interface PillInputProps {
  values: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  className?: string;
}

const MAX_UNDO_HISTORY = 20;

export function PillInput({ values, onChange, placeholder, className }: PillInputProps) {
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const historyRef = useRef<string[][]>([]);

  const pushHistory = useCallback(() => {
    historyRef.current.push([...values]);
    if (historyRef.current.length > MAX_UNDO_HISTORY) {
      historyRef.current.shift();
    }
  }, [values]);

  const undo = useCallback(() => {
    const prev = historyRef.current.pop();
    if (prev) onChange(prev);
  }, [onChange]);

  const addValue = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      if (values.includes(trimmed)) return;
      pushHistory();
      onChange([...values, trimmed]);
    },
    [values, onChange, pushHistory],
  );

  const removeValue = useCallback(
    (index: number) => {
      pushHistory();
      onChange(values.filter((_, i) => i !== index));
      requestAnimationFrame(() => inputRef.current?.focus());
    },
    [values, onChange, pushHistory],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "z") {
        event.preventDefault();
        undo();
        return;
      }

      if (event.key === "Enter" || event.key === ",") {
        event.preventDefault();
        addValue(inputValue);
        setInputValue("");
        return;
      }

      if (event.key === "Backspace" && inputValue === "" && values.length > 0) {
        removeValue(values.length - 1);
      }
    },
    [inputValue, values, addValue, removeValue, undo],
  );

  const handleBlur = useCallback(() => {
    if (inputValue.trim()) {
      addValue(inputValue);
      setInputValue("");
    }
  }, [inputValue, addValue]);

  return (
    <div
      className={cn(
        "flex min-h-[32px] cursor-text flex-wrap items-center border-b border-transparent transition-colors focus-within:border-coral/40",
        className,
      )}
      onClick={() => inputRef.current?.focus()}
    >
      {values.map((value, index) => (
        <span key={index} className="inline-flex items-center">
          <span className="group/tag inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-sm text-ink transition-colors hover:bg-bg-alt">
            {value}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeValue(index);
              }}
              className="inline-flex cursor-pointer items-center rounded-sm p-0.5 text-ink-muted opacity-0 transition-all group-hover/tag:opacity-100 hover:text-error focus-visible:outline-none"
              aria-label={`${value} 삭제`}
            >
              <X size={11} />
            </button>
          </span>
          {index < values.length - 1 && (
            <span className="text-sm text-ink-muted/40">,</span>
          )}
        </span>
      ))}
      <input
        ref={inputRef}
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        placeholder={values.length === 0 ? placeholder : "추가..."}
        className="min-w-[60px] flex-1 bg-transparent px-1 py-0.5 text-sm text-ink outline-none placeholder:text-ink-muted/60"
      />
    </div>
  );
}
