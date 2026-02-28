"use client";

import { cn } from "@/core/utils/cn";

interface ChipOption {
  value: string;
  label: string;
  color?: string;
  dotColor?: string;
}

interface ChipGroupBaseProps {
  options: ChipOption[];
  columns?: number;
  className?: string;
}

interface SingleSelectProps extends ChipGroupBaseProps {
  multiple?: false;
  value: string;
  onChange: (value: string) => void;
}

interface MultiSelectProps extends ChipGroupBaseProps {
  multiple: true;
  value: string[];
  onChange: (value: string[]) => void;
}

type ChipGroupProps = SingleSelectProps | MultiSelectProps;

export function ChipGroup(props: ChipGroupProps) {
  const { options, columns = 4, className } = props;

  const isSelected = (optionValue: string): boolean => {
    if (props.multiple) {
      return props.value.includes(optionValue);
    }
    return props.value === optionValue;
  };

  const handleClick = (optionValue: string) => {
    if (props.multiple) {
      const newValues = props.value.includes(optionValue)
        ? props.value.filter((v) => v !== optionValue)
        : [...props.value, optionValue];
      props.onChange(newValues);
    } else {
      props.onChange(optionValue);
    }
  };

  return (
    <div
      className={cn("grid gap-2", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
    >
      {options.map((option) => {
        const selected = isSelected(option.value);
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => handleClick(option.value)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md border px-2 py-2.5 text-sm font-normal transition-all",
              selected
                ? "border-coral bg-coral-light font-semibold text-coral"
                : "border-border bg-surface text-ink-light hover:bg-bg-alt",
            )}
          >
            {option.dotColor && (
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: option.dotColor }}
              />
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
