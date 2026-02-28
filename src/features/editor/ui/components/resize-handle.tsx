"use client";

interface ResizeHandleProps {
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
  /** Which side of the editor this handle sits on */
  side: "left" | "right";
}

export function ResizeHandle({
  isDragging,
  handleProps,
  side,
}: ResizeHandleProps) {
  return (
    <div
      {...handleProps}
      className="group relative hidden w-[5px] shrink-0 cursor-col-resize lg:block"
      style={{ touchAction: "none" }}
      aria-label={
        side === "left"
          ? "왼쪽 패널 크기 조절"
          : "오른쪽 패널 크기 조절"
      }
    >
      {/* Visual line — centered within the 5px hit area */}
      <div
        className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 transition-colors duration-150"
        style={{
          backgroundColor: isDragging
            ? "var(--coral)"
            : "transparent",
        }}
      />
      {/* Hover highlight */}
      <div
        className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 opacity-0 transition-opacity duration-150 group-hover:opacity-100"
        style={{
          backgroundColor: isDragging ? "var(--coral)" : "var(--border)",
        }}
      />
    </div>
  );
}
