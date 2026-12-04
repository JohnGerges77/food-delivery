"use client";

import Image from "next/image";
import { FolderOpen, LayoutDashboard, Package, Settings, ShoppingBag, Store } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect } from "react";
import { DashboardModal } from "@/components/features/dashboard/DashboardUI";
import { Link, usePathname } from "@/i18n/navigation";
import { useAuthStore } from "@/store/auth-store";
import { routes } from "@/lib/routes";

export const ownerNavigation = [
  { href: routes.dashboard, en: "Overview", ar: "نظرة عامة", icon: LayoutDashboard },
  { href: routes.orders, en: "Orders", ar: "الطلبات", icon: ShoppingBag },
  { href: routes.products, en: "Products", ar: "المنتجات", icon: Package },
  { href: routes.categories, en: "Categories", ar: "الأقسام", icon: FolderOpen },
  { href: routes.settings, en: "Settings", ar: "الإعدادات", icon: Settings },
];

export function DashboardSidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const ar = useLocale() === "ar";
  const context = useAuthStore((state) => state.context);
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    function closeOnDesktop() { if (desktop.matches) onClose(); }
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open, onClose]);

  function nav(close?: () => void) {
    return <nav aria-label={ar ? "صفحات المالك" : "Owner pages"} className="grid gap-1">
      {ownerNavigation.map(({ href, en, ar: arabic, icon: Icon }) =>
        <Link href={href} key={href} aria-current={pathname === href ? "page" : undefined} className="owner-nav-link" onClick={close}>
          <Icon size={18} aria-hidden="true" />{ar ? arabic : en}
        </Link>)}
    </nav>;
  }

  const brand = <span className="owner-brand">
    <span className="owner-brand-mark"><Image src="/logo.webp" alt="" fill sizes="80px" loading="eager" /></span>
    <span><bdi dir="ltr" className="owner-brand-name">SAVORA</bdi>
      <span className="owner-brand-context">{ar ? "إدارة المطعم" : "Restaurant management"}</span></span>
  </span>;
  const identity = context && <div className="owner-rail-identity">
    <Store size={17} aria-hidden="true" />
    <div className="min-w-0">
      <p className="truncate text-sm font-bold" title={context.restaurant.name}><bdi>{context.restaurant.name}</bdi></p>
      <p className="truncate text-xs text-[color:var(--text-muted)]" title={context.user.name}><bdi>{context.user.name}</bdi></p>
    </div>
  </div>;

  return <>
    <aside className="owner-sidebar fixed inset-y-0 start-0 z-40">
      <Link href={routes.dashboard} className="owner-rail-brand">{brand}</Link>
      {nav()}
      {identity}
    </aside>
    <DashboardModal open={open} title={brand} onClose={onClose} drawer>
      {nav(onClose)}
      {identity}
    </DashboardModal>
  </>;
}
