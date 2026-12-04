"use client";

import { ChevronDown, Search, X } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";

export const actionClass = "owner-action inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-55";

export function DashboardCard({ children, className = "" }: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={`owner-card min-w-0 ${className}`}>{children}</div>;
}

export function ActionButton({ children, variant = "primary", className = "", ...props }:
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  return <button className={`${actionClass} owner-action--${variant} ${className}`} type="button" {...props}>{children}</button>;
}

export function SearchInput({ value, onChange, placeholder }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const ar = useLocale() === "ar";
  const input = useRef<HTMLInputElement>(null);
  return <div className="relative min-w-0">
    <Search aria-hidden="true" className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-[color:var(--text-muted)]" size={17} />
    <input ref={input} aria-label={placeholder} className={`${inputClass} ps-9 pe-11 [&::-webkit-search-cancel-button]:appearance-none`}
      onChange={(event) => onChange(event.target.value)} placeholder={placeholder} type="search" value={value} />
    {value ? <button aria-label={ar ? "مسح البحث" : "Clear search"}
      className="owner-icon-action absolute inset-y-0 end-0 w-11" onClick={() => { onChange(""); input.current?.focus(); }} type="button">
      <X aria-hidden="true" size={16} />
    </button> : null}
  </div>;
}

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const ar = useLocale() === "ar";
  const normalized = status.toLowerCase();
  const tone = ["active", "available", "delivered", "ready"].includes(normalized) ? "positive"
    : ["cancelled", "unavailable"].includes(normalized) ? "negative"
    : ["pending", "preparing"].includes(normalized) ? "pending" : "neutral";
  const arabic: Record<string, string> = { active: "نشط", inactive: "غير نشط", available: "متاح", unavailable: "غير متاح", pending: "قيد الانتظار", delivered: "تم التسليم", cancelled: "ملغي" };

  return <span className={`owner-status owner-status--${tone}`}>
    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
    {label ?? (ar ? arabic[normalized] : undefined) ?? status.replaceAll("-", " ")}
  </span>;
}

export function DashboardModal({ open, title, children, onClose, compact = false, drawer = false, initialFocus }: {
  open: boolean;
  title: React.ReactNode;
  children: React.ReactNode;
  onClose: () => void;
  compact?: boolean;
  drawer?: boolean;
  initialFocus?: string;
}) {
  const ar = useLocale() === "ar";
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.showModal();
    const first = initialFocus ? dialog.querySelector<HTMLElement>(initialFocus) : closeRef.current;
    first?.focus({ preventScroll: !initialFocus });
    const viewport = window.visualViewport;
    let frame = 0;
    const keepFieldVisible = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = dialog.querySelector<HTMLElement>("input:focus, textarea:focus, select:focus");
        if (!field) return;
        const bounds = field.getBoundingClientRect();
        const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
        if (bounds.bottom > bottom - 12 || bounds.top < dialog.getBoundingClientRect().top) {
          field.scrollIntoView({ block: "center" });
        }
      });
    };
    const resize = () => {
      if (viewport) {
        const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
        dialog.style.setProperty("--owner-visual-height", viewport.height + "px");
        dialog.style.setProperty("--owner-keyboard-inset", inset + "px");
      }
      keepFieldVisible();
    };
    resize();
    dialog.addEventListener("focusin", keepFieldVisible);
    viewport?.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      viewport?.removeEventListener("resize", resize);
      dialog.removeEventListener("focusin", keepFieldVisible);
      dialog.close();
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [open, initialFocus]);

  if (!open) return null;
  return <dialog ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} data-lenis-prevent
    className={`owner-dialog ${drawer ? "owner-dialog--drawer" : compact ? "owner-dialog--compact" : ""}`}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onClick={(event) => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>
    <div className="owner-dialog-heading">
      <h2 id={titleId} className="min-w-0 [overflow-wrap:anywhere] text-lg font-bold">{title}</h2>
      <button ref={closeRef} className="owner-icon-action size-11 shrink-0" type="button"
        aria-label={ar ? "إغلاق النافذة" : "Close modal"} onClick={onClose}><X size={19} aria-hidden="true" /></button>
    </div>
    {children}
  </dialog>;
}

export function SettingsSection({ title, icon: Icon, children, expanded = false, invalid = false }: {
  title: string;
  icon: typeof ChevronDown;
  children: React.ReactNode;
  expanded?: boolean;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(expanded);
  return <details className="owner-card owner-settings-section" open={open || invalid} onToggle={(event) => {
    setOpen(event.currentTarget.open);
  }}>
    <summary>
      <h2 className="owner-setting-label"><Icon size={17} aria-hidden="true" />{title}</h2>
      <ChevronDown className="owner-setting-chevron" size={16} aria-hidden="true" />
    </summary>
    <div className="owner-settings-fields">{children}</div>
  </details>;
}

export const inputClass = "owner-input min-h-11 w-full min-w-0 rounded-lg border px-3 text-base sm:text-sm";
export const textareaClass = "owner-input min-h-20 w-full min-w-0 resize-y rounded-lg border px-3 py-2 text-base leading-relaxed sm:text-sm";
