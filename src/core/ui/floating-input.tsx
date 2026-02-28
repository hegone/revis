"use client";

import { type ReactNode, type KeyboardEvent, useState, type ChangeEvent } from "react";
import { cn } from "@/core/utils/cn";

interface FloatingInputProps {
  icon?: ReactNode;
  label: string;
  type?: string;
  value: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  rightElement?: ReactNode;
  name?: string;
  autoComplete?: string;
  placeholder?: string;
}

export function FloatingInput({
  icon,
  label,
  type = "text",
  value,
  onChange,
  onKeyDown,
  rightElement,
  name,
  autoComplete,
}: FloatingInputProps) {
  const [focused, setFocused] = useState(false);
  const active = focused || value.length > 0;

  const hasIcon = Boolean(icon);
  const leftOffset = hasIcon ? "left-[44px]" : "left-[15px]";
  const inputPadding = hasIcon
    ? active
      ? "px-[44px] pb-2 pt-[22px]"
      : "px-[44px] py-4"
    : active
      ? "px-[15px] pb-2 pt-[22px]"
      : "px-[15px] py-4";

  return (
    <div
      className={cn(
        "auth-animated relative mb-3.5 overflow-hidden rounded-xl transition-all duration-250",
        focused
          ? "bg-white/90 ring-[1.5px] ring-coral shadow-[0_0_0_3px_rgba(240,98,94,0.06)]"
          : "bg-bg-alt ring-[1.5px] ring-transparent",
      )}
      style={{ transitionTimingFunction: "cubic-bezier(.16,1,.3,1)" }}
    >
      {hasIcon && (
        <span
          className={cn(
            "pointer-events-none absolute left-[15px] top-1/2 z-[2] flex -translate-y-1/2 transition-colors duration-200",
            focused ? "text-coral" : "text-ink-muted",
          )}
        >
          {icon}
        </span>
      )}

      <label
        className={cn(
          "pointer-events-none absolute z-[2] font-sans transition-all duration-200",
          leftOffset,
          focused ? "text-coral" : "text-ink-muted",
          active
            ? "top-2 translate-y-0 text-[10px] font-medium"
            : "top-1/2 -translate-y-1/2 text-sm font-light",
        )}
        style={{ transitionTimingFunction: "cubic-bezier(.16,1,.3,1)" }}
      >
        {label}
      </label>

      <input
        type={type}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        name={name}
        autoComplete={autoComplete}
        className={cn(
          "relative z-[1] w-full bg-transparent text-sm font-normal text-foreground outline-none transition-[padding] duration-200",
          inputPadding,
          rightElement && "pr-[42px]",
        )}
      />

      {rightElement && (
        <span className="absolute right-3.5 top-1/2 z-[3] flex -translate-y-1/2 cursor-pointer text-ink-muted transition-colors duration-150">
          {rightElement}
        </span>
      )}
    </div>
  );
}
