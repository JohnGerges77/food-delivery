"use client";

import {
  Search,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { getPublicProducts, type PublicPage, type PublicProduct } from "@/services/public-menu";
import { StorefrontProductCard } from "@/components/features/storefront/StorefrontProductCard";
import { useStorefront } from "@/components/features/storefront/StorefrontContext";

export function MenuOrderingPage({ initialProducts, initialPagination, aqua, cafe, intro }: {
  initialProducts: PublicProduct[]; initialPagination: PublicPage | null;
  aqua?: { category: string; query: string };
  cafe?: { category: string };
  intro?: ReactNode;
}) {
  const locale = useLocale();
  const t = useTranslations("storefront");
  const components = useTranslations("components");
  const { restaurant, categories, orderingEnabled } = useStorefront();
  const localizedCategories = [{ id: "all", label: t("all") },
    ...categories.map((category) => ({ id: category.id, label: category.name }))];
  const categoryLabels = useMemo(() => new Map(categories.map((category) => [category.id, category.name])), [categories]);
  const requestedCategory = (aqua ?? cafe)?.category;
  const initialCategory = requestedCategory && categoryLabels.has(requestedCategory) ? requestedCategory : "all";
  const [products, setProducts] = useState(initialCategory === "all" ? initialProducts : []);
  const [pagination, setPagination] = useState(initialCategory === "all" ? initialPagination : null);
  const [query, setQuery] = useState(aqua?.query ?? "");
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [loading, setLoading] = useState(initialCategory !== "all");
  const [menuError, setMenuError] = useState<"" | "categoryLoadError" | "moreLoadError">("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (activeCategory === "all") return;
    let active = true;
    getPublicProducts(restaurant.slug, 1, { categoryId: activeCategory, locale }).then((result) => {
      if (active) { setProducts(result.products); setPagination(result.pagination); setLoading(false); setMenuError(""); }
    }).catch(() => {
      if (active) { setLoading(false); setMenuError("categoryLoadError"); }
    });
    return () => { active = false; };
  }, [activeCategory, restaurant.slug, retry, locale]);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return products.filter((product) => {
      const matchesCategory =
        activeCategory === "all" || product.categoryId === activeCategory;
      const matchesQuery =
        !normalizedQuery ||
        [product.name, product.description ?? "", categoryLabels.get(product.categoryId) ?? ""]
          .join(" ")
          .toLowerCase()
          .includes(normalizedQuery);

      return categoryLabels.has(product.categoryId) && matchesCategory && matchesQuery;
    });
  }, [activeCategory, products, query, categoryLabels]);

  function selectCategory(categoryId: string) {
    if (categoryId === activeCategory) return;
    setActiveCategory(categoryId);
    setQuery("");
    setMenuError("");
    setLoading(categoryId !== "all");
    setProducts(categoryId === "all" ? initialProducts : []);
    setPagination(categoryId === "all" ? initialPagination : null);
  }

  async function loadMore() {
    if (!pagination?.hasNext || loading) return;
    setLoading(true);
    setMenuError("");
    try {
      const result = await getPublicProducts(restaurant.slug, pagination.page + 1,
        { locale, ...(activeCategory === "all" ? {} : { categoryId: activeCategory }) });
      setProducts((current) => [...current, ...result.products]);
      setPagination(result.pagination);
    } catch {
      setMenuError("moreLoadError");
    } finally { setLoading(false); }
  }

  const searchControl = (
    <label className="relative block">
      <span className="sr-only">{components("searchMenu")}</span>
      <Search
        aria-hidden="true"
        className="absolute start-4 top-1/2 -translate-y-1/2 text-[color:var(--primary-light)]"
        size={18}
      />
      <input
        className="h-13 w-full rounded-full border border-white/10 bg-white/[0.045] pl-12 pr-12 text-sm text-[color:var(--text)] outline-none shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-all placeholder:text-[color:var(--text-muted)]/60 focus:border-[color:var(--primary)]/65 focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--sf-primary)_12%,transparent)]"
        onChange={(event) => setQuery(event.target.value)}
        placeholder={components("searchMenu")}
        type="search"
        value={query}
      />
      {query ? (
        <button
          aria-label={t("clearSearch")}
          className="absolute end-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-[color:var(--text-muted)] transition-colors hover:bg-white/[0.08] hover:text-[color:var(--primary-light)]"
          onClick={() => setQuery("")}
          type="button"
        >
          <X aria-hidden="true" size={15} />
        </button>
      ) : null}
    </label>
  );
  const categoryControls = (
    <div
      aria-label={t("categories")}
      data-menu-chips
      className="flex flex-wrap gap-2 lg:justify-end"
      role="group"
    >
      {localizedCategories.map((category) => (
        <button
          className={`h-10 flex-auto rounded-full border px-3 text-xs font-semibold transition-all sm:h-11 sm:flex-none sm:px-4 sm:text-sm ${
            activeCategory === category.id
              ? "border-[color:var(--primary)] bg-[color:var(--primary)] text-[color:var(--sf-on-primary)] shadow-[0_14px_34px_color-mix(in_srgb,var(--sf-primary)_28%,transparent)]"
              : "border-white/10 bg-white/[0.035] text-[color:var(--text-muted)] hover:border-[color:var(--primary)]/45 hover:text-[color:var(--primary-light)]"
          }`}
          key={category.id}
          onClick={() => selectCategory(category.id)}
          aria-pressed={activeCategory === category.id}
          type="button"
        >
          <span>{category.label}</span>
        </button>
      ))}
    </div>
  );

  return (
    <main data-aqua-menu={aqua ? "" : undefined} className="overflow-x-clip bg-[color:var(--background)] text-[color:var(--text)]">
      {intro}
      <section data-menu-filters className="relative lg:sticky z-30 border-y border-white/10 bg-[color:var(--background)]/86 px-4 py-3 shadow-[0_18px_56px_rgba(0,0,0,0.32)] backdrop-blur-2xl sm:px-6 lg:top-[4.75rem] lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-3 lg:grid-cols-[minmax(15rem,0.75fr)_minmax(0,1.25fr)] lg:items-center">
          {aqua || cafe ? <>{categoryControls}{searchControl}</> : <>{searchControl}{categoryControls}</>}
        </div>
      </section>

      <p data-menu-search-note className="mx-auto max-w-7xl px-4 pt-4 text-xs text-[color:var(--text-muted)] sm:px-6 lg:px-8">
        {t("loadedSearchNote")}
      </p>
      <section data-menu-list className="px-4 py-8 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <div className="mx-auto max-w-7xl">
          <div data-menu-list-heading className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="text-sm font-semibold tracking-[0.22em] text-[color:var(--gold)] uppercase">
                {t("itemCount", { count: visibleProducts.length, countText: String(visibleProducts.length) })}
              </div>
              <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">
                {t("menuHeading")}
              </h2>
            </div>
            <p className="max-w-xl text-sm leading-7 text-[color:var(--text-muted)]">
              {t(orderingEnabled ? "viewOrAdd" : "viewItem")}
            </p>
          </div>

          {menuError && <div className="mb-6 rounded-[1.2rem] border border-red-400/30 bg-red-400/10 p-5" role="alert">{t(menuError)}<button className="ml-3 underline" onClick={() => activeCategory === "all" ? loadMore() : setRetry((value) => value + 1)} type="button">{t("retry")}</button></div>}
          {loading && products.length === 0 ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={t("loadingMenu")}>{[1, 2, 3, 4].map((value) => <div className="h-80 animate-pulse rounded-[1.35rem] bg-white/[0.06]" key={value} />)}</div> : visibleProducts.length === 0 ? (
            <div
              className="rounded-[1.45rem] border border-white/12 bg-[linear-gradient(145deg,rgba(255,255,255,0.075),rgba(255,255,255,0.026)_60%,color-mix(in_srgb,var(--sf-primary)_4%,transparent))] p-8 text-center shadow-[0_24px_70px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.07)] backdrop-blur-xl"
            >
              <div className="mx-auto flex size-16 items-center justify-center rounded-full border border-[color:var(--primary)]/30 bg-[color:var(--primary)]/12 text-[color:var(--primary-light)]">
                <Search aria-hidden="true" size={26} />
              </div>
              <h3 className="mt-5 text-2xl font-semibold">{t(query.trim() ? "noResults" : "emptyItems")}</h3>
              <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[color:var(--text-muted)]">
                {t(query.trim() ? "loadedSearchEmpty" : activeCategory === "all" ? "emptyMenu" : "emptyCategory")}
              </p>
              <button
                className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full border border-white/12 bg-white/[0.045] px-6 text-sm font-bold text-[color:var(--text)] transition-colors hover:border-[color:var(--primary)]/45 hover:text-[color:var(--primary-light)]"
                onClick={() => {
                  setQuery("");
                  selectCategory("all");
                }}
                type="button"
              >
                {t("resetFilters")}
              </button>
            </div>
          ) : (
            <div data-menu-grid className="grid gap-3 sm:gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {visibleProducts.map((product) => <StorefrontProductCard key={product.id}
                product={product} categoryName={categoryLabels.get(product.categoryId)} showMetadata={!cafe} />)}
            </div>
          )}
          {pagination?.hasNext && <div className="mt-10 flex justify-center"><button className="min-h-12 rounded-full border border-[color:var(--primary)]/45 bg-white/[0.04] px-8 text-sm font-bold text-[color:var(--primary-light)] transition-all hover:bg-[color:var(--primary)]/12 disabled:opacity-50" disabled={loading} onClick={loadMore} type="button">{t(loading ? "loading" : "loadMore")}</button></div>}
        </div>
      </section>

    </main>
  );
}
