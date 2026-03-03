"use client";

import type { RelationPropertyField } from "@/core/types/codex";

interface PresetMetaFieldsProps {
  schema: RelationPropertyField[];
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  disabled?: boolean;
}

export function PresetMetaFields({ schema, values, onChange, disabled }: PresetMetaFieldsProps) {
  const handleChange = (key: string, value: unknown) => {
    onChange({ ...values, [key]: value });
  };

  if (schema.length === 0) return null;

  return (
    <div className="space-y-3">
      {schema.map((field) => (
        <div key={field.key}>
          <label className="text-muted-foreground mb-1 block text-sm">{field.label}</label>
          {field.type === "text" && (
            <input
              type="text"
              className="border-border bg-background w-full rounded-md border px-3 py-1.5 text-sm"
              value={(values[field.key] as string) ?? ""}
              onChange={(e) => handleChange(field.key, e.target.value)}
              disabled={disabled}
            />
          )}
          {field.type === "number" && (
            <input
              type="number"
              className="border-border bg-background w-full rounded-md border px-3 py-1.5 text-sm"
              value={(values[field.key] as number) ?? ""}
              onChange={(e) =>
                handleChange(field.key, e.target.value ? Number(e.target.value) : undefined)
              }
              disabled={disabled}
            />
          )}
          {field.type === "select" && field.options && (
            <select
              className="border-border bg-background w-full rounded-md border px-3 py-1.5 text-sm"
              value={(values[field.key] as string) ?? ""}
              onChange={(e) => handleChange(field.key, e.target.value || undefined)}
              disabled={disabled}
            >
              <option value="">선택...</option>
              {field.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}
          {field.type === "boolean" && (
            <label className="flex items-center gap-2 text-sm text-ink-muted">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={Boolean(values[field.key])}
                onChange={(e) => handleChange(field.key, e.target.checked)}
                disabled={disabled}
              />
              <span>{field.label}</span>
            </label>
          )}
        </div>
      ))}
    </div>
  );
}
