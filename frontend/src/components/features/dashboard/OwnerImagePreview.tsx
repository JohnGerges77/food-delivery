"use client";

import Image from "next/image";
import { useState } from "react";
import { useLocale } from "next-intl";
import { CatalogImage } from "./CatalogImage";
import { DashboardModal } from "./DashboardUI";

export function OwnerImagePreview({ src, label }: { src: string; label: string }) {
  const ar = useLocale() === "ar";
  const [open, setOpen] = useState(false);
  const blob = src.startsWith("blob:");
  return <>
    <button aria-label={ar ? `تكبير ${label}` : `Enlarge ${label}`} aria-haspopup="dialog" type="button"
      onClick={() => setOpen(true)} className="owner-thumbnail owner-image-preview block size-16">
      {blob ? <Image alt="" src={src} unoptimized fill sizes="64px" className="object-cover" /> : <CatalogImage src={src} alt="" sizes="64px" thumbnail />}
    </button>
    <DashboardModal open={open} title={label} onClose={() => setOpen(false)}>
      <div className="relative h-[min(48dvh,28rem)] overflow-hidden rounded-lg bg-[color:var(--card-muted)]">
        {blob ? <Image alt={label} src={src} unoptimized fill sizes="(max-width: 640px) 100vw, 640px" className="object-contain" />
          : <CatalogImage src={src} alt={label} sizes="(max-width: 640px) 100vw, 640px" contain />}
      </div>
    </DashboardModal>
  </>;
}
