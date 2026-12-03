"use client";

import { ownerText } from "./owner-copy";

import { CheckCircle2, CircleAlert, X } from "lucide-react";
import { useEffect } from "react";
import { useLocale } from "next-intl";

export function CatalogToast({ message, error = false, onClose }: { message: string; error?: boolean; onClose: () => void }) {
  const ar = useLocale() === "ar";
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onClose, error ? 10_000 : 5_000);
    return () => window.clearTimeout(timer);
  }, [message, error, onClose]);
  if (!message) return null;
  const Icon = error ? CircleAlert : CheckCircle2;
  return <div role={error ? "alert" : "status"} className="owner-card fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 ms-auto flex max-w-sm items-center gap-2 p-2 ps-3 text-sm shadow-lg">
    <Icon aria-hidden="true" className={error ? "shrink-0 text-[color:var(--owner-negative)]" : "shrink-0 text-[color:var(--owner-positive)]"} size={19} />
    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{message}</span>
    <button type="button" aria-label={ownerText(ar ? "ar" : "en", "Dismiss notification")} className="owner-icon-action size-11 shrink-0" onClick={onClose}>
      <X aria-hidden="true" size={16} />
    </button>
  </div>;
}
