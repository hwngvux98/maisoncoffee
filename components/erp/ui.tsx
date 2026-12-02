"use client";

import { useEffect, useId, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { X } from "lucide-react";
import { create } from "zustand";
import type { Tone } from "@/lib/erp/labels";
import type { Command } from "@/lib/erp/commands";
import { exec } from "@/lib/erp/store";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

/* ----------------------------------------------------------------- Button */

type Variant = "primary" | "secondary" | "ghost" | "danger";

const variants: Record<Variant, string> = {
  primary: "bg-green-700 text-cream-050 hover:bg-green-800 shadow-sm",
  secondary: "bg-white text-ink-900 border border-line-strong hover:bg-cream-050",
  ghost: "text-ink-700 hover:bg-black/5",
  danger: "bg-white text-flag-red border border-flag-red/40 hover:bg-flag-red/5",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      {...props}
      className={cx(
        "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "h-8 px-2.5 text-[13px]" : "h-10 px-4 text-sm",
        variants[variant],
        className
      )}
    />
  );
}

/* ------------------------------------------------------------------- Card */

export function Card({ children, className, title, actions }: { children: ReactNode; className?: string; title?: ReactNode; actions?: ReactNode }) {
  return (
    <section className={cx("min-w-0 rounded-xl border border-line bg-white", className)}>
      {(title || actions) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="text-[15px] font-semibold text-ink-900">{title}</h2>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-[28px] leading-tight text-green-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ Badge */

const tones: Record<Tone, string> = {
  neutral: "bg-black/5 text-ink-700",
  info: "bg-sky-100 text-sky-800",
  warn: "bg-amber-100 text-amber-800",
  good: "bg-green-100 text-green-800",
  bad: "bg-red-100 text-red-800",
  accent: "bg-violet-100 text-violet-800",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx("inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", tones[tone])}>
      {children}
    </span>
  );
}

/* ----------------------------------------------------------------- Inputs */

export const inputClass =
  "h-10 w-full rounded-lg border border-line-strong bg-white px-3 text-sm text-ink-900 outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-600/20 disabled:bg-black/5";

export function Field({ label, children, hint, className }: { label: string; children: (id: string) => ReactNode; hint?: string; className?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-[13px] font-medium text-ink-700">
        {label}
      </label>
      {children(id)}
      {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
    </div>
  );
}

/** Number input that keeps a local string while typing. */
export function NumberInput({
  value,
  onChange,
  id,
  min,
  step,
  className,
  placeholder,
}: {
  value: number;
  onChange: (n: number) => void;
  id?: string;
  min?: number;
  step?: number | "any";
  className?: string;
  placeholder?: string;
}) {
  const [text, setText] = useState(String(value));
  const [last, setLast] = useState(value);
  if (value !== last) {
    setLast(value);
    if (Number(text) !== value) setText(String(value));
  }
  return (
    <input
      id={id}
      type="number"
      inputMode="decimal"
      min={min}
      step={step ?? "any"}
      placeholder={placeholder}
      className={cx(inputClass, "tabular-nums", className)}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (!Number.isNaN(n)) {
          setLast(n);
          onChange(n);
        }
      }}
    />
  );
}

/* ------------------------------------------------------------------ Modal */

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          "flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl",
          wide ? "sm:max-w-3xl" : "sm:max-w-lg"
        )}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 text-ink-500 hover:bg-black/5" aria-label="Đóng">
            <X size={18} />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Stats */

export function Stat({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "good" | "bad" | "warn" }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <p className="text-[13px] text-ink-500">{label}</p>
      <p className="mt-1 text-[22px] font-semibold tabular-nums leading-tight text-ink-900">{value}</p>
      {sub && (
        <p
          className={cx(
            "mt-1 text-xs",
            tone === "good" ? "text-green-700" : tone === "bad" ? "text-flag-red" : tone === "warn" ? "text-amber-700" : "text-ink-500"
          )}
        >
          {sub}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Table */

export const th = "px-3 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink-500 whitespace-nowrap";
export const thR = cx(th, "text-right");
export const td = "px-3 py-2.5 align-middle";
export const tdR = cx(td, "text-right tabular-nums whitespace-nowrap");

export function TableWrap({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm [&_tbody_tr]:border-t [&_tbody_tr]:border-line [&_tbody_tr:hover]:bg-cream-050/60">
        {children}
      </table>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="px-4 py-10 text-center text-sm text-ink-500">{children}</div>;
}

/* ------------------------------------------------------------------- Tabs */

export function Tabs<T extends string>({ tabs, value, onChange }: { tabs: { id: T; label: string }[]; value: T; onChange: (t: T) => void }) {
  return (
    <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto rounded-lg bg-black/5 p-1">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={cx(
            "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            value === t.id ? "bg-white text-green-800 shadow-sm" : "text-ink-500 hover:text-ink-900"
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Toast */

interface ToastState {
  items: { id: number; text: string; kind: "ok" | "err" }[];
  push: (text: string, kind?: "ok" | "err") => void;
}

let toastId = 0;
export const useToast = create<ToastState>((set) => ({
  items: [],
  push: (text, kind = "ok") => {
    const id = ++toastId;
    set((s) => ({ items: [...s.items, { id, text, kind }] }));
    setTimeout(() => set((s) => ({ items: s.items.filter((t) => t.id !== id) })), kind === "err" ? 6000 : 3000);
  },
}));

export function toast(text: string) {
  useToast.getState().push(text, "ok");
}
export function toastError(text: string) {
  useToast.getState().push(text, "err");
}

/**
 * Run a command and toast the outcome. Resolves to the result on success,
 * or null on failure (the error has already been shown).
 */
export async function act(cmd: Command, success: string): Promise<{ createdId?: string } | null> {
  const r = await exec(cmd);
  if (!r.ok) {
    toastError(r.error);
    return null;
  }
  toast(success);
  return r;
}

export function Toaster() {
  const items = useToast((s) => s.items);
  return (
    <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 print:hidden z-[60] flex max-w-sm flex-col gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          className={cx(
            "pointer-events-auto rounded-lg px-4 py-3 text-sm shadow-lg",
            t.kind === "err" ? "bg-flag-red text-white" : "bg-green-800 text-cream-050"
          )}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------- Show more */

export function useLimit(step = 50) {
  const [limit, setLimit] = useState(step);
  return { limit, more: () => setLimit((l) => l + step), reset: () => setLimit(step) };
}

export function ShowMore({ shown, total, onMore }: { shown: number; total: number; onMore: () => void }) {
  if (shown >= total) return null;
  return (
    <div className="border-t border-line p-3 text-center">
      <Button size="sm" variant="ghost" onClick={onMore}>
        Xem thêm ({total - shown} dòng)
      </Button>
    </div>
  );
}
