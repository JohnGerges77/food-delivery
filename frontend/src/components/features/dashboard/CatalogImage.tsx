"use client";

import { FolderOpen, ImageIcon } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { useLocale } from "next-intl";
import { validOwnerImageUrl } from "@/services/owner-catalog-common";
import { isManagedImage } from "@/services/owner-media-service";
import { missingImageLabel } from "./owner-copy";

export function CatalogImage({ src, alt, sizes = "8rem", thumbnail = false, folder = false, contain = false }: {
  src: string | null;
  alt: string;
  sizes?: string;
  thumbnail?: boolean;
  folder?: boolean;
  contain?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const locale = useLocale();
  const url = thumbnail && src && isManagedImage(src) ? src.replace(/\/large$/, "/small") : src;
  const Placeholder = folder ? FolderOpen : ImageIcon;
  if (!url || !validOwnerImageUrl(url) || failedSrc === url) {
    return <div role={alt ? "img" : undefined} aria-label={alt ? missingImageLabel(locale, alt) : undefined} className="grid size-full place-items-center bg-[color:var(--card-muted)] text-[color:var(--text-muted)]">
      <Placeholder aria-hidden="true" size={20} />
    </div>;
  }
  return <Image alt={alt} className={contain ? "object-contain" : "object-cover"} fill sizes={sizes} src={url} unoptimized loading="lazy" onError={() => setFailedSrc(url)} />;
}
