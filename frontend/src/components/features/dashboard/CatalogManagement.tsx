"use client";

import { Ellipsis, Pencil, SlidersHorizontal } from "lucide-react";
import { useId, useState } from "react";
import { useLocale } from "next-intl";
import { ActionButton, DashboardModal } from "./DashboardUI";

export function CatalogActions({ name, busy, opening, onEdit, onMore }: {
  name: string;
  busy: boolean;
  opening: boolean;
  onEdit: () => void;
  onMore: () => void;
}) {
  const ar = useLocale() === "ar";
  return <div className="owner-row-actions flex items-center justify-end gap-1">
    <button type="button" className="owner-icon-action owner-row-edit flex min-w-11 gap-1.5 px-2 text-sm font-semibold"
      aria-label={ar ? `تعديل ${name}` : `Edit ${name}`} disabled={busy || opening} onClick={onEdit}>
      <Pencil aria-hidden="true" className="hidden sm:block" size={14} />{ar ? "تعديل" : "Edit"}
    </button>
    <button type="button" className="owner-icon-action owner-row-menu size-11" aria-haspopup="dialog"
      aria-label={ar ? `إجراءات ${name}` : `More actions for ${name}`} disabled={busy || opening} onClick={onMore}>
      <Ellipsis aria-hidden="true" size={20} />
    </button>
  </div>;
}

export function CatalogActionSheet({ name, onClose, children }: {
  name?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return <DashboardModal open={Boolean(name)} title={name ?? ""} onClose={onClose} compact>
    <div className="grid gap-1">{children}</div>
  </DashboardModal>;
}

export function CatalogFilterBar({ search, active, children }: { search: React.ReactNode; active: string[]; children: React.ReactNode; }) {
  const ar = useLocale() === "ar";
  const [open, setOpen] = useState(false);
  const id = useId();
  return <div className="owner-filters">
    {search}
    <ActionButton className="owner-filter-trigger" variant="ghost" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      <SlidersHorizontal size={16} aria-hidden="true" />
      {ar ? "الفلاتر" : "Filters"}{active.length > 0 ? <span className="owner-filter-count">{active.length}</span> : null}
    </ActionButton>
    <div id={id} hidden={!open} className="owner-filter-fields owner-card">{children}</div>
    {active.length > 0 ? <div className="col-span-full flex flex-wrap gap-1.5 text-xs text-[color:var(--text-muted)]" aria-live="polite">
      {active.map((label, index) => <span className="max-w-full rounded-md bg-[color:var(--card-muted)] px-2 py-1 [overflow-wrap:anywhere]" key={index}>{label}</span>)}
    </div> : null}
  </div>;
}

export function CatalogPagination({ page, pageCount, hasNext, onPage }: {
  page: number;
  pageCount: number;
  hasNext: boolean;
  onPage: (page: number) => void;
}) {
  const ar = useLocale() === "ar";
  return <nav aria-label={ar ? "صفحات النتائج" : "Result pages"} className="mt-4 flex flex-wrap items-center justify-between gap-2">
    <ActionButton variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>{ar ? "السابق" : "Previous"}</ActionButton>
    <span className="text-sm text-[color:var(--text-muted)]">{ar ? `صفحة ${page} من ${pageCount}` : `Page ${page} of ${pageCount}`}</span>
    <ActionButton variant="ghost" disabled={!hasNext} onClick={() => onPage(page + 1)}>{ar ? "التالي" : "Next"}</ActionButton>
  </nav>;
}
