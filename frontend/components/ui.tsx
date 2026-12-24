"use client";

import { LoaderCircle, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { buttonClass, type ButtonStyle } from "./button-style";

export function Button({
  variant,
  size,
  busy,
  className = "",
  children,
  disabled,
  type = "button",
  ...props
}: React.ComponentProps<"button"> & ButtonStyle & { busy?: boolean }) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`${buttonClass({ variant, size })} ${className}`}
      {...props}
    >
      {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** A button that stays busy while its action runs. */
export function ActionButton({
  action,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "onClick" | "busy"> & {
  action: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      {...props}
      busy={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await action();
        } finally {
          setBusy(false);
        }
      }}
    />
  );
}

const CONTROL =
  "block w-full rounded-lg border border-line bg-paper px-3 text-base text-ink placeholder:text-muted/70 hover:border-brand-mid/60 focus:border-brand-mid focus:outline-2 focus:outline-offset-0 focus:outline-brand-mid/30";

export function Field({
  label,
  hint,
  children,
  className = "",
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function Input({ className = "", ...props }: React.ComponentProps<"input">) {
  return <input className={`${CONTROL} h-11 ${className}`} {...props} />;
}

export function Textarea({ className = "", ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={`${CONTROL} py-2 ${className}`} {...props} />;
}

export function Select({ className = "", ...props }: React.ComponentProps<"select">) {
  return <select className={`${CONTROL} h-11 ${className}`} {...props} />;
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-45 ${
        checked ? "bg-leaf" : "bg-[#b9afc6]"
      }`}
    >
      <span
        className={`absolute top-1 left-1 size-5 rounded-full bg-white transition-transform ${
          checked ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

const TONE = {
  neutral: "bg-brand-wash text-brand",
  wait: "bg-turmeric-wash text-turmeric-ink",
  good: "bg-leaf-wash text-[#0a5f4c]",
  bad: "bg-chili-wash text-chili",
};

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: keyof typeof TONE;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${TONE[tone]}`}
    >
      {children}
    </span>
  );
}

/** Modal dialog; a bottom sheet on phones. Mount it to open it. */
export function Dialog({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.documentElement.style.overflow = "";
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => {
        if (event.target === ref.current) onClose();
      }}
      className={`m-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-paper text-ink sm:mb-auto sm:rounded-2xl print:inset-0! print:bottom-auto! print:m-0! print:max-h-none print:max-w-none! print:overflow-visible ${
        wide ? "sm:max-w-3xl" : "sm:max-w-lg"
      }`}
    >
      <div className="flex max-h-[92dvh] animate-rise flex-col print:max-h-none">
        <header className="flex items-center justify-between gap-4 border-b border-line py-3 pr-3 pl-5 print:hidden">
          <h2 id={titleId} className="text-xl font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-10 place-items-center rounded-lg text-muted hover:bg-ground hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </header>
        <div className="overflow-y-auto overscroll-contain p-5 print:overflow-visible print:p-0">
          {children}
        </div>
        {footer && (
          <footer className="flex flex-wrap justify-end gap-2 border-t border-line p-4 print:hidden">
            {footer}
          </footer>
        )}
      </div>
    </dialog>
  );
}

export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#cbc1d8] px-6 py-12 text-center">
      <h2 className="text-xl font-bold">{title}</h2>
      {children && <p className="mx-auto mt-1 max-w-md text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="grid min-h-60 place-items-center text-muted">
      <span className="flex items-center gap-2">
        <LoaderCircle className="size-5 animate-spin" aria-hidden />
        {label}
      </span>
    </div>
  );
}

export function LoadError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <Empty title="This did not load" action={<Button onClick={retry}>Try again</Button>}>
      {error.message}
    </Empty>
  );
}

export function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
      <h1 className="display text-3xl sm:text-4xl">{title}</h1>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
