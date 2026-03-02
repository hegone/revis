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

export function PillInput({ values, onChange, placeholder, className }: PillInputProps) {
  const [inputValue, setInputValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const addValue = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      if (values.includes(trimmed)) return;
      onChange([...values, trimmed]);
    },
    [values, onChange],
  );

  const removeValue = useCallback(
    (index: number) => {
      onChange(values.filter((_, i) => i !== index));
    },
    [values, onChange],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter" || event.key === ",") {
        event.preventDefault();
        addValue(inputValue);
        setInputValue("");
        return;
      }

      // Backspace on empty input removes last pill
      if (event.key === "Backspace" && inputValue === "" && values.length > 0) {
        removeValue(values.length - 1);
      }
    },
    [inputValue, values, addValue, removeValue],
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
        "flex min-h-[36px] flex-wrap items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 transition-colors focus-within:border-coral focus-within:ring-2 focus-within:ring-coral/20",
        className,
      )}
      onClick={() => inputRef.current?.focus()}
    >
      {values.map((value, index) => (
        <span
          key={index}
          className="inline-flex items-center gap-1 rounded-full bg-coral-light px-2.5 py-0.5 text-xs font-medium text-coral animate-scale-in"
        >
          {value}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              removeValue(index);
            }}
            className="inline-flex cursor-pointer items-center rounded-full p-0.5 text-coral/60 transition-colors duration-150 hover:bg-coral/10 hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
          >
            <X size={12} />
          </button>
        </span>
      ))}
      <input
        ref={inputRef}
        type="text"
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={handleBlur}
        placeholder={values.length === 0 ? placeholder : ""}
        className="min-w-[80px] flex-1 border-none bg-transparent py-0.5 text-sm text-ink outline-none placeholder:text-ink-muted"
      />
    </div>
  );
}
