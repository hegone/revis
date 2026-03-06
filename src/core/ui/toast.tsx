"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

interface Toast {
  id: string;
  message: string;
  type: "success" | "error" | "warning";
}

interface ToastContextValue {
  addToast: (message: string, type?: "success" | "error" | "warning") => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timerIdsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timers = timerIdsRef.current;
    return () => {
      for (const timerId of timers) {
        clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const addToast = useCallback(
    (message: string, type: "success" | "error" | "warning" = "success") => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev, { id, message, type }]);
      const timerId = setTimeout(() => {
        timerIdsRef.current.delete(timerId);
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 2500);
      timerIdsRef.current.add(timerId);
    },
    [],
  );

  return (
    <ToastContext value={useMemo(() => ({ addToast }), [addToast])}>
      {children}
      {/* Toast container — fixed bottom-center, newest on top */}
      <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 flex-col-reverse gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`animate-slide-up rounded-lg px-4 py-2 text-sm font-medium text-white shadow-lg ${
              toast.type === "error"
                ? "bg-[var(--error)]"
                : toast.type === "warning"
                  ? "bg-[var(--warning)]"
                  : "bg-[var(--ink)]"
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
