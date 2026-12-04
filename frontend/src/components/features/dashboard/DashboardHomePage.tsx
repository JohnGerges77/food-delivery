"use client";

import { orderReference } from "@/lib/order-reference";

import { OwnerOrderActivity } from "./owner-order-activity";
import { ownerText } from "./owner-copy";

import { RefreshCw } from "lucide-react";
import { useLocale } from "next-intl";
import { useContext, useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { ApiError } from "@/services/api-client";
import { listOwnerOrders, operationalOrderStatus, ownerOrderDate, ownerOrderStatusLabel, type OwnerOrder, type OwnerOrderStatusGroup } from "@/services/owner-orders-service";
import { comparisonLabel, getOwnerAnalytics, type Activity, type AnalyticsPeriod, type Breakdowns, type Overview, type ProductRank, type TopProducts, type Trends } from "@/services/owner-analytics-service";
import { useAuthStore } from "@/store/auth-store";
import { ActionButton, DashboardCard, StatusBadge, actionClass, inputClass } from "./DashboardUI";
import { ActivityHeatmap, AreaChart, DonutChart, money } from "./AnalyticsCharts";

type Section = "overview" | "trends" | "breakdowns" | "activity";
type SectionData = { overview: Overview; trends: Trends; breakdowns: Breakdowns; activity: Activity };
type Entry<T> = { period: AnalyticsPeriod; value?: T; error?: boolean };
type DashboardData = { [K in Section]?: Entry<SectionData[K]> };
const periods: AnalyticsPeriod[] = ["7d", "30d", "6m", "12m"];
const sections: Section[] = ["overview", "trends", "breakdowns", "activity"];
const statusKeys: OwnerOrderStatusGroup[] = ["pending", "delivered", "cancelled"];
const copy = {
  en: { title: "Overview", context: "Live owner analytics", period: "Reporting period (UTC)", refresh: "Refresh", retry: "Retry", failed: "Could not load this section.", orders: "Total Orders", value: "Delivered Order Value", pending: "Pending Orders", average: "Average Delivered Order Value", delivered: "Delivered Orders", cancelled: "Cancelled Orders", completion: "Delivery Completion Rate", performance: "Orders Performance", performanceInfo: "Created by order date · delivered by delivery date", valueInfo: "Value at delivery date · operational value, not verified payments", statuses: "Current Order Status", statusInfo: "Current status of orders created in this period", methods: "Order Submission Methods", methodsInfo: "Saved Direct or WhatsApp orders; WhatsApp send is unconfirmed", products: "Top Products", productsInfo: "Delivered item snapshots; value excludes delivery fees", noProducts: "No delivered products yet", activity: "Order Activity", activityInfo: "Order creation by weekday and hour · UTC", busiestDay: "Busiest day", busiestHour: "Busiest hour", none: "No activity yet", recent: "Recent Orders", recentInfo: "Latest guest orders flowing through the kitchen.", allOrders: "View All Orders", noOrders: "No orders yet", quantity: "Quantity", itemValue: "Item value", top5: "Top 5", top10: "Top 10", previous: "Previous period" },
  ar: { title: "نظرة عامة", context: "تحليلات المالك المباشرة", period: "فترة التقرير (UTC)", refresh: "تحديث", retry: "إعادة المحاولة", failed: "تعذّر تحميل هذا القسم.", orders: "إجمالي الطلبات", value: "قيمة الطلبات المسلّمة", pending: "طلبات قيد الانتظار", average: "متوسط قيمة الطلب المسلّم", delivered: "طلبات مسلّمة", cancelled: "طلبات ملغاة", completion: "معدل إتمام التوصيل", performance: "أداء الطلبات", performanceInfo: "الإنشاء حسب تاريخ الطلب · التسليم حسب تاريخ التسليم", valueInfo: "القيمة حسب تاريخ التسليم · ليست مدفوعات مؤكدة", statuses: "حالات الطلبات الحالية", statusInfo: "الحالة الحالية للطلبات المنشأة في هذه الفترة", methods: "طرق إرسال الطلبات", methodsInfo: "طلبات محفوظة مباشرة أو عبر واتساب؛ إرسال واتساب غير مؤكّد", products: "المنتجات الأفضل", productsInfo: "عناصر الطلبات المسلّمة المحفوظة؛ القيمة بدون رسوم التوصيل", noProducts: "لا توجد منتجات مسلّمة بعد", activity: "نشاط الطلبات", activityInfo: "إنشاء الطلبات حسب اليوم والساعة · UTC", busiestDay: "أنشط يوم", busiestHour: "أنشط ساعة", none: "لا يوجد نشاط بعد", recent: "أحدث الطلبات", recentInfo: "أحدث طلبات الضيوف في المطبخ.", allOrders: "كل الطلبات", noOrders: "لا توجد طلبات بعد", quantity: "الكمية", itemValue: "قيمة العناصر", top5: "أول 5", top10: "أول 10", previous: "الفترة السابقة" },
};
const periodLabels = { en: { "7d": "Last 7 Days", "30d": "Last 30 Days", "6m": "Last 6 Months", "12m": "Last 12 Months" }, ar: { "7d": "آخر 7 أيام", "30d": "آخر 30 يومًا", "6m": "آخر 6 أشهر", "12m": "آخر 12 شهرًا" } };
const loadingAnalytics = { en: "Loading analytics", ar: "جارٍ تحميل التحليلات" };
const count = (n: number, locale: string) => new Intl.NumberFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", { maximumFractionDigits: 2 }).format(n);
const weekdays = { en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], ar: ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"] };
function utcWindow(from: string, toExclusive: string, locale: string) {
  const f = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-US", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
  return `${f.format(new Date(from))} – ${f.format(new Date(Date.parse(toExclusive) - 86_400_000))} UTC`;
}
const stateOf = (entry: Entry<unknown> | undefined, period: AnalyticsPeriod): "loading" | "error" | "ready" => !entry || entry.period !== period ? "loading" : entry.error ? "error" : entry.value ? "ready" : "loading";
function SectionFrame({ children, state, retry, error }: { children: React.ReactNode; state: "loading" | "error" | "ready"; retry: () => void; error: string }) {
  const locale = useLocale() === "ar" ? "ar" : "en";
  return <DashboardCard className="p-3.5 sm:p-5"><div className={state === "loading" ? "min-h-40" : ""} aria-busy={state === "loading"}>{state === "loading" ? <div className="motion-safe:animate-pulse space-y-5" aria-label={loadingAnalytics[locale]}><div className="h-6 w-44 rounded bg-white/10" /><div className="h-52 rounded-2xl bg-white/[.05]" /></div> : state === "error" ? <div className="grid min-h-64 place-content-center gap-4 text-center"><p className="text-[color:var(--text-muted)]">{error}</p><ActionButton onClick={retry} variant="ghost">{copy[locale].retry}</ActionButton></div> : children}</div></DashboardCard>;
}
export function DashboardHomePage() {
  const context = useAuthStore((s) => s.context);
  if (!context) return null;
  return <AnalyticsView key={`${context.user.id}:${context.restaurant.id}:${context.restaurant.currency}`} restaurant={context.restaurant.name} currency={context.restaurant.currency} />;
}
function AnalyticsView({ restaurant, currency }: { restaurant: string; currency: string }) {
  const locale = useLocale() === "ar" ? "ar" : "en"; const t = copy[locale];
  const restore = useAuthStore((s) => s.restore);
  const [period, setPeriod] = useState<AnalyticsPeriod>("30d");
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<DashboardData>({});
  const [rankBy, setRankBy] = useState<ProductRank>("quantitySold");
  const [limit, setLimit] = useState<5 | 10>(5);
  const [top, setTop] = useState<(Entry<TopProducts> & { rankBy: ProductRank; limit: 5 | 10 }) | undefined>();
  const reportOrders = useContext(OwnerOrderActivity);
  const [recent, setRecent] = useState<{ orders?: OwnerOrder[]; error?: boolean }>({});
  useEffect(() => {
    const controller = new AbortController(); let cancelled = false;
    for (const section of sections) void getOwnerAnalytics(section, period, { signal: controller.signal }).then((value) => {
      if (!cancelled) setData((old) => ({ ...old, [section]: { period, value } }));
    }).catch((error: unknown) => {
      if (cancelled) return;
      if (error instanceof ApiError && error.status === 401) { void restore(); return; }
      setData((old) => ({ ...old, [section]: { period, error: true } }));
    });
    return () => { cancelled = true; controller.abort(); };
  }, [period, revision, restore]);
  useEffect(() => {
    const controller = new AbortController(); let cancelled = false;
    void getOwnerAnalytics("top-products", period, { signal: controller.signal, rankBy, limit }).then((value) => {
      if (!cancelled) setTop({ period, rankBy, limit, value });
    }).catch((error: unknown) => {
      if (cancelled) return;
      if (error instanceof ApiError && error.status === 401) { void restore(); return; }
      setTop({ period, rankBy, limit, error: true });
    });
    return () => { cancelled = true; controller.abort(); };
  }, [period, rankBy, limit, revision, restore]);
  useEffect(() => {
    let cancelled = false;
    void listOwnerOrders({ page: 1, limit: 5 }).then((result) => {
      if (cancelled) return;
      setRecent({ orders: result.orders });
      reportOrders(result.orders);
    }).catch((error: unknown) => {
      if (cancelled) return;
      if (error instanceof ApiError && error.status === 401) { void restore(); return; }
      setRecent({ error: true });
    });
    return () => { cancelled = true; };
  }, [revision, restore, reportOrders]);
  const refresh = () => { setData({}); setTop(undefined); setRecent({}); setRevision((n) => n + 1); };
  const overview = data.overview?.period === period ? data.overview.value : undefined;
  const trends = data.trends?.period === period ? data.trends.value : undefined;
  const breakdowns = data.breakdowns?.period === period ? data.breakdowns.value : undefined;
  const activity = data.activity?.period === period ? data.activity.value : undefined;
  const topReady = top?.period === period && top.rankBy === rankBy && top.limit === limit ? top : undefined;
  const matches = (value: { from: string; toExclusive: string; currency: string } | undefined) => !!value && value.currency === currency && (!overview || (overview.from === value.from && overview.toExclusive === value.toExclusive));
  const state = (section: Section) => stateOf(data[section], period);
  const overviewState = state("overview") === "ready" && overview?.currency !== currency ? "error" : state("overview");
  const visualState = (entryState: "loading" | "error" | "ready", value: { from: string; toExclusive: string; currency: string } | undefined) => entryState === "ready" && !matches(value) ? "error" : entryState;
  const cards = overview ? [
    { title: t.orders, metric: overview.totalOrders, format: (n: number) => count(n, locale) },
    { title: t.value, metric: overview.deliveredOrderValue, format: (n: number) => money(n, currency, locale) },
    { title: t.pending, metric: overview.pendingOrders, format: (n: number) => count(n, locale) },
    { title: t.average, metric: overview.averageDeliveredOrderValue, format: (n: number) => money(n, currency, locale) },
    { title: locale === "ar" ? "معدل الإلغاء" : "Cancellation Rate", metric: overview.cancellationRate, format: (n: number) => `${count(n, locale)}%` },
    { title: t.delivered, metric: overview.ordersDeliveredInPeriod, format: (n: number) => count(n, locale) },
    { title: t.cancelled, metric: overview.cancelledOrders, format: (n: number) => count(n, locale) },
    { title: t.completion, metric: overview.deliveryCompletionRate, format: (n: number) => `${count(n, locale)}%` },
  ] : [];
  return <section className="owner-overview space-y-3 sm:space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <p className="owner-restaurant-title font-bold">{restaurant}</p>
        <p className="text-xs text-[color:var(--text-muted)]">{overview ? utcWindow(overview.from, overview.toExclusive, locale) : t.period}</p>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        <div role="group" aria-label={t.period} className="grid min-w-0 flex-1 grid-cols-2 gap-1 min-[375px]:grid-cols-4">
          {periods.map((p) => <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)}
            className="owner-order-tab min-h-11 rounded-lg px-1.5 text-xs font-semibold sm:px-3">{periodLabels[locale][p]}</button>)}
        </div>
        <button className="owner-icon-action size-11 shrink-0 border border-[color:var(--border)]" type="button"
          onClick={refresh} aria-label={t.refresh}><RefreshCw size={16} aria-hidden="true" /><span className="sr-only">{t.refresh}</span></button>
      </div>
    </div>
    <div className="owner-metrics grid grid-cols-2 gap-2 xl:grid-cols-4" aria-live="polite">
      {overviewState === "ready" && overview ? cards.map((card) => <div key={card.title}>
        <p className="text-xs font-semibold text-[color:var(--text-muted)]">{card.title}</p>
        <p className="mt-1 text-lg font-bold tabular-nums [overflow-wrap:anywhere] sm:text-xl">{card.format(card.metric.current)}</p>
        {card.metric.percentageChange !== null && <p className="mt-1 text-xs text-[color:var(--text-muted)]">{comparisonLabel(card.metric, locale)}</p>}
        <p className="text-xs text-[color:var(--text-muted)]">{t.previous}: {card.format(card.metric.previous)}</p>
      </div>) : overviewState === "error" ? <div className="col-span-full"><p>{t.failed}</p><ActionButton variant="ghost" onClick={refresh}>{t.retry}</ActionButton></div>
        : Array.from({ length: 8 }, (_, i) => <div key={i} className="min-h-24 motion-safe:animate-pulse" />)}
    </div>
    <div className="grid gap-3 sm:gap-4 xl:grid-cols-[1.1fr_0.9fr]"><SectionFrame state={visualState(state("trends"), trends)} retry={refresh} error={t.failed}><h3 className="text-base font-bold sm:text-lg">{t.performance}</h3><p className="mt-2 text-sm text-[color:var(--text-muted)]">{t.performanceInfo}</p>{trends && matches(trends) ? <AreaChart rows={trends.series} granularity={trends.granularity} currency={currency} locale={locale} kind="orders" /> : null}</SectionFrame><SectionFrame state={visualState(stateOf(topReady, period), topReady?.value)} retry={refresh} error={t.failed}><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-base font-bold sm:text-lg">{t.products}</h3><p className="mt-2 text-sm text-[color:var(--text-muted)]">{t.productsInfo}</p></div></div><div className="mt-3 flex flex-wrap gap-2"><select aria-label={t.products} className={inputClass + " max-w-full sm:w-auto"} value={rankBy} onChange={(e) => setRankBy(e.target.value as ProductRank)}><option value="quantitySold">{t.quantity}</option><option value="deliveredItemValue">{t.itemValue}</option></select><select aria-label={ownerText(locale, "Top product count")} className={inputClass + " max-w-full sm:w-auto"} value={limit} onChange={(e) => setLimit(Number(e.target.value) as 5 | 10)}><option value="5">{t.top5}</option><option value="10">{t.top10}</option></select></div><div className="mt-4 grid gap-3">{topReady?.value?.products.length ? topReady.value.products.map((p) => <div key={p.productId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-[color:var(--border)] pb-2"><div className="min-w-0"><div className="font-semibold [overflow-wrap:anywhere]">#{p.rank} {p.productName}</div><div className="mt-1 text-sm text-[color:var(--text-muted)]">{count(p.quantitySold, locale)} {t.quantity}</div></div><div className="text-end text-sm font-semibold text-[color:var(--owner-accent)]">{money(p.deliveredItemValue, currency, locale)}</div></div>) : <p className="rounded-xl border border-white/10 p-5 text-sm text-[color:var(--text-muted)]">{t.noProducts}</p>}</div></SectionFrame></div>
    <div className="grid gap-3 sm:gap-4 lg:grid-cols-2"><SectionFrame state={visualState(state("breakdowns"), breakdowns)} retry={refresh} error={t.failed}><h3 className="text-base font-bold sm:text-lg">{t.statuses}</h3><p className="mt-2 text-sm text-[color:var(--text-muted)]">{t.statusInfo}</p>{breakdowns && matches(breakdowns) ? <DonutChart slices={breakdowns.statuses} total={breakdowns.totalOrders} locale={locale} labels={Object.fromEntries(statusKeys.map((key) => [key, ownerOrderStatusLabel(key, locale)]))} /> : null}</SectionFrame><SectionFrame state={visualState(state("breakdowns"), breakdowns)} retry={refresh} error={t.failed}><h3 className="text-base font-bold sm:text-lg">{t.methods}</h3><p className="mt-2 text-sm text-[color:var(--text-muted)]">{t.methodsInfo}</p>{breakdowns && matches(breakdowns) ? <DonutChart slices={breakdowns.submissionMethods} total={breakdowns.totalOrders} locale={locale} labels={{ direct: locale === "ar" ? "مباشر" : "Direct", whatsapp: "WhatsApp" }} /> : null}</SectionFrame></div>
    <SectionFrame state={visualState(state("activity"), activity)} retry={refresh} error={t.failed}><h3 className="text-base font-bold sm:text-lg">{t.activity}</h3><p className="mt-2 text-sm text-[color:var(--text-muted)]">{t.activityInfo}</p>{activity && matches(activity) ? <><ActivityHeatmap cells={activity.cells} locale={locale} /><div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-[color:var(--text-muted)]"><span>{t.busiestDay}: {activity.insights.busiestWeekday ? weekdays[locale][activity.insights.busiestWeekday.weekday] : t.none}</span><span>{t.busiestHour}: {activity.insights.busiestHour ? `${String(activity.insights.busiestHour.hour).padStart(2, "0")}:00 UTC` : t.none}</span></div></> : null}</SectionFrame>
    <DashboardCard className="p-3.5 sm:p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h3 className="text-base font-bold sm:text-lg">{t.recent}</h3><p className="mt-2 text-sm text-[color:var(--text-muted)]">{t.recentInfo}</p></div><Link href={routes.orders} className={actionClass + " owner-action--ghost"}>{t.allOrders}</Link></div>{recent.error ? <p className="mt-6 text-sm text-[color:var(--text-muted)]">{t.failed} <button className="text-[color:var(--owner-accent)] underline" onClick={refresh}>{t.retry}</button></p> : !recent.orders ? <div className="mt-6 h-36 motion-safe:animate-pulse rounded-xl bg-white/[.05]" /> : recent.orders.length === 0 ? <p className="mt-6 text-sm text-[color:var(--text-muted)]">{t.noOrders}</p> : <><div className="mt-3 hidden lg:block"><table className="owner-catalog-table"><thead className="text-xs font-semibold tracking-[0.16em] text-[color:var(--gold)] uppercase"><tr className="border-b border-white/10"><th className="py-3 text-start">{locale === "ar" ? "الطلب" : "Order"}</th><th className="py-3 text-start">{locale === "ar" ? "العميل" : "Customer"}</th><th className="py-3 text-start">{locale === "ar" ? "الحالة" : "Status"}</th><th className="py-3 text-start">{locale === "ar" ? "الإجمالي" : "Total"}</th><th className="py-3 text-start">{locale === "ar" ? "الوقت" : "Time"}</th></tr></thead><tbody className="divide-y divide-white/10">{recent.orders.map((order) => <tr key={order.id} className="text-[color:var(--text-muted)]"><td className="py-4 font-semibold text-[color:var(--text)]"><bdi dir="ltr">{orderReference(order)}</bdi></td><td>{order.customerName}</td><td><StatusBadge status={operationalOrderStatus(order.status)} label={ownerOrderStatusLabel(order.status, locale)} /></td><td className="text-[color:var(--owner-accent)]">{money(order.total, currency, locale)}</td><td>{ownerOrderDate(order.createdAt, locale)}</td></tr>)}</tbody></table></div>
      <div className="owner-list mt-3 lg:hidden">{recent.orders.map((order) => <article key={order.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 p-2.5">
        <div className="min-w-0 [overflow-wrap:anywhere]"><p className="text-sm font-bold"><bdi dir="ltr">{orderReference(order)}</bdi></p>
          <p className="text-sm">{order.customerName}</p><p className="text-xs text-[color:var(--text-muted)]">{ownerOrderDate(order.createdAt, locale)}</p></div>
        <div className="grid justify-items-end gap-1"><StatusBadge status={operationalOrderStatus(order.status)} label={ownerOrderStatusLabel(order.status, locale)} />
          <bdi className="text-sm font-semibold text-[color:var(--owner-accent)]">{money(order.total, currency, locale)}</bdi></div>
      </article>)}</div></>}</DashboardCard>
  </section>;
}
