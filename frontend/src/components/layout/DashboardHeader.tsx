"use client";

import { Bell, ExternalLink, LogOut, Menu, Moon, Sun } from "lucide-react";
import { useLocale } from "next-intl";
import { useId, useState } from "react";
import { DashboardModal } from "@/components/features/dashboard/DashboardUI";
import { useTheme } from "@/hooks/useTheme";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { storefrontPath } from "@/lib/storefront-url";
import { useAuthStore } from "@/store/auth-store";
import { ownerNavigation } from "./DashboardSidebar";

export function DashboardHeader({ onMenuClick, menuOpen, hasUnread, onNotificationsRead }: {
  onMenuClick: () => void;
  menuOpen: boolean;
  hasUnread: boolean;
  onNotificationsRead: () => void;
}) {
  const ar = useLocale() === "ar";
  const pathname = usePathname();
  const current = ownerNavigation.find(({ href }) => pathname === href) ?? ownerNavigation[0];
  const router = useRouter();
  const logout = useAuthStore((state) => state.logout);
  const context = useAuthStore((state) => state.context);
  const { isLight, toggleTheme } = useTheme();
  const unreadDescription = useId();
  const themeLabel = isLight ? (ar ? "التبديل للوضع الداكن" : "Switch to dark mode") : (ar ? "التبديل للوضع الفاتح" : "Switch to light mode");
  const [panel, setPanel] = useState<"account" | "notifications" | null>(null);
  const close = () => setPanel(null);

  async function handleLogout() {
    close();
    try {
      await logout();
      router.replace(routes.login);
    } catch {
      // The layout checks the owner session before displaying protected screens.
    }
  }

  return <header className="owner-header">
    <div className="owner-header-inner">
      <button className="owner-icon-action owner-header-control owner-menu-trigger size-11 shrink-0" type="button"
        aria-label={ar ? "فتح قائمة لوحة التحكم" : "Open dashboard menu"} aria-haspopup="dialog"
        aria-expanded={menuOpen} onClick={onMenuClick}><Menu size={20} aria-hidden="true" /></button>
      <h1 className="owner-header-title">{ar ? current.ar : current.en}</h1>
      <button className="owner-icon-action owner-header-control size-11 shrink-0" type="button"
        aria-label={themeLabel} title={themeLabel} onClick={toggleTheme}>
        <Sun size={18} aria-hidden="true" className="owner-theme-sun" />
        <Moon size={18} aria-hidden="true" className="owner-theme-moon" />
      </button>
      <button className="owner-icon-action owner-header-control size-11 shrink-0" type="button" aria-label={ar ? "الإشعارات" : "Notifications"}
        aria-describedby={hasUnread ? unreadDescription : undefined}
        aria-haspopup="dialog" aria-expanded={panel === "notifications"} onClick={() => { onNotificationsRead(); setPanel("notifications"); }}>
        <Bell size={18} aria-hidden="true" />
        {hasUnread && <><span className="owner-unread-dot" aria-hidden="true" />
          <span id={unreadDescription} className="sr-only">{ar ? "نشاط طلبات غير مقروء" : "Unread order activity"}</span></>}
      </button>
      <button className="owner-icon-action owner-header-account size-11 shrink-0" type="button" aria-label={ar ? "حساب المالك" : "Owner account"}
        aria-haspopup="dialog" aria-expanded={panel === "account"} onClick={() => setPanel("account")}>
        <span className="owner-avatar" aria-hidden="true">{context?.user.name.slice(0, 2).toUpperCase() ?? "SA"}</span>
      </button>
    </div>
    <DashboardModal open={panel === "notifications"} title={ar ? "الإشعارات" : "Notifications"} onClose={close} compact>
      <p className="px-2 text-sm text-[color:var(--text-muted)]">{ar ? "تابع الطلبات الجديدة من صفحة الطلبات." : "Check the Orders page for new orders."}</p>
      <Link className="owner-sheet-action mt-2" onClick={close} href={routes.orders}>{ar ? "عرض الطلبات" : "View orders"}</Link>
    </DashboardModal>
    <DashboardModal open={panel === "account"} title={ar ? "حساب المالك" : "Owner account"} onClose={close} compact>
      {context ? <div className="mb-2 border-b border-[color:var(--border)] px-2 pb-3 [overflow-wrap:anywhere]">
        <p className="font-semibold">{context.user.name}</p>
        <p className="text-sm text-[color:var(--text-muted)]"><bdi>{context.user.email}</bdi></p>
      </div> : null}
      <Link className="owner-sheet-action" href={context ? storefrontPath(context.restaurant.slug) : routes.home} prefetch={false} onClick={close}
        aria-label={ar ? "عرض واجهة المطعم" : "View storefront"}>
        <ExternalLink size={18} aria-hidden="true" />{ar ? "عرض واجهة المطعم" : "View storefront"}
      </Link>
      <button className="owner-sheet-action" type="button" onClick={() => void handleLogout()}>
        <LogOut size={18} aria-hidden="true" />{ar ? "تسجيل الخروج" : "Log out"}
      </button>
    </DashboardModal>
  </header>;
}
