"use client";

import { BarChart3, FolderOpen, LayoutDashboard, Package, Settings, ShoppingBag } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect } from "react";
import { DashboardModal } from "@/components/features/dashboard/DashboardUI";
import { Link, usePathname } from "@/i18n/navigation";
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

  return <>
    <aside className="owner-sidebar fixed inset-y-0 start-0 z-40 hidden px-3 pt-3 lg:flex">
      <Link href={routes.dashboard} className="mb-4 flex min-h-11 items-center gap-2 px-3 font-bold">
        <BarChart3 size={20} className="text-[color:var(--owner-accent)]" aria-hidden="true" />Savora
      </Link>
      {nav()}
    </aside>
    <DashboardModal open={open} title="Savora" onClose={onClose} drawer>{nav(onClose)}</DashboardModal>
  </>;
}
