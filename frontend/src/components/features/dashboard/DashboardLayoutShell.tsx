"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { DashboardSidebar } from "@/components/layout/DashboardSidebar";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { dashboardAccess, useAuthStore } from "@/store/auth-store";
import { operationalOrderStatus, type OwnerOrder } from "@/services/owner-orders-service";
import { OwnerOrderActivity } from "./owner-order-activity";
import "./owner-dashboard.css";

export function DashboardLayoutShell({ children }: { children: React.ReactNode }) {
  const ar = useLocale() === "ar";
  const pathname = usePathname();
  const router = useRouter();
  const restaurantId = useAuthStore((state) => state.context?.restaurant.id);
  const status = useAuthStore((state) => state.status);
  const restore = useAuthStore((state) => state.restore);
  const revalidate = useAuthStore((state) => state.revalidate);
  const access = dashboardAccess(status, pathname === routes.login);

  useEffect(() => {
    void restore();
  }, [restore]);

  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") void revalidate(); };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [revalidate]);

  useEffect(() => {
    if (access === "redirect") router.replace(routes.login);
  }, [access, router]);

  if (access === "login") {
    return children;
  }

  if (access !== "show") {
    return (
      <main className="grid min-h-screen place-items-center bg-[color:var(--background)] px-6 text-center text-[color:var(--text)]" aria-live="polite">
        {status === "unavailable" ? (
          <div>
            <p>{ar ? "تعذر الاتصال بالخادم. حاول مرة أخرى." : "Cannot reach the server. Please try again."}</p>
            <button className="mt-4 rounded-xl bg-[color:var(--primary)] px-5 py-3 font-semibold text-[color:var(--background)]" onClick={() => void restore()} type="button">{ar ? "إعادة المحاولة" : "Retry"}</button>
          </div>
        ) : <p>{ar ? "جارٍ التحقق من الجلسة…" : "Checking your session…"}</p>}
      </main>
    );
  }

  return <OwnerWorkspace key={restaurantId}>{children}</OwnerWorkspace>;
}

function OwnerWorkspace({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [latestPending, setLatestPending] = useState(0);
  const [seenThrough, setSeenThrough] = useState(0);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const reportOrders = useCallback((orders: OwnerOrder[]) => {
    const latest = orders.reduce((result, order) => operationalOrderStatus(order.status) === "pending"
      ? Math.max(result, Date.parse(order.createdAt) || 0) : result, 0);
    if (latest > 0) setLatestPending((previous) => Math.max(previous, latest));
  }, []);

  return <div className="owner-dashboard">
    <DashboardSidebar open={menuOpen} onClose={closeMenu} />
    <DashboardHeader menuOpen={menuOpen} onMenuClick={() => setMenuOpen(true)}
      hasUnread={latestPending > seenThrough} onNotificationsRead={() => setSeenThrough(latestPending)} />
    <OwnerOrderActivity.Provider value={reportOrders}>
      <main className="owner-main min-w-0 px-3 py-3 sm:px-5 sm:py-5 lg:px-6">{children}</main>
    </OwnerOrderActivity.Provider>
  </div>;
}
