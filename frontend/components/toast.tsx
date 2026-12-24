"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { errorMessage } from "@/lib/api";

interface Toast {
  id: number;
  text: string;
  tone: "good" | "bad";
}

interface ToastApi {
  show: (text: string, tone?: Toast["tone"]) => void;
  /** Runs an action, reports the outcome and returns whether it worked. */
  run: (action: () => Promise<unknown>, success?: string) => Promise<boolean>;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const show = useCallback((text: string, tone: Toast["tone"] = "good") => {
    const id = nextId.current++;
    setToasts((current) => [...current.slice(-2), { id, text, tone }]);
    setTimeout(
      () => setToasts((current) => current.filter((toast) => toast.id !== id)),
      tone === "bad" ? 7000 : 3000,
    );
  }, []);

  const value = useMemo<ToastApi>(
    () => ({
      show,
      async run(action, success) {
        try {
          await action();
          if (success) show(success);
          return true;
        } catch (error) {
          show(errorMessage(error), "bad");
          return false;
        }
      },
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* A popover sits above open dialogs. */}
      <ToastList toasts={toasts} />
    </ToastContext.Provider>
  );
}

function ToastList({ toasts }: { toasts: Toast[] }) {
  const raise = (element: HTMLDivElement | null) => {
    if (!element || !toasts.length) return;
    if (element.matches(":popover-open")) element.hidePopover();
    element.showPopover();
  };
  return (
    <div
      ref={raise}
      popover="manual"
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-4 m-auto mt-0 w-fit max-w-[92vw] overflow-visible bg-transparent print:hidden"
    >
      <div className="flex flex-col items-center gap-2">
        {toasts.map((toast) => (
          <p
            key={toast.id}
            className={`animate-rise rounded-lg px-4 py-2.5 text-base font-medium text-white shadow-lg ${
              toast.tone === "bad" ? "bg-chili" : "bg-ink"
            }`}
          >
            {toast.text}
          </p>
        ))}
      </div>
    </div>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast needs a ToastProvider");
  return context;
}
