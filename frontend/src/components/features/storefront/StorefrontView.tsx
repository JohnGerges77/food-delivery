import { notFound, redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { cache, Suspense, type ReactNode } from "react";
import { PublicMenuError, getPublicCatalog, getPublicProductDetail, getPublicRestaurant, localPreviewSlug,
  validateStorefrontSlug, type PublicCategory, type PublicRestaurant } from "@/services/public-menu";
import { createPublicCatalogCache } from "@/services/public-catalog-cache";
import { storefrontCheckoutAvailability } from "@/services/guest-checkout-service";
import { resolveStorefrontTheme } from "@/lib/storefront-theme";
import { HeroSection } from "@/components/features/landing/HeroSection";
import { safePublicImage } from "@/lib/public-menu-presentation";
import { StorefrontFooter, StorefrontFrame, StorefrontPageScope } from "./StorefrontFrame";
import { storefrontPath } from "@/lib/storefront-url";
import { StorefrontContent } from "./StorefrontContent";

export type StorefrontPage = "home" | "menu" | "product" | "cart" | "checkout" | "about";

const isBeta = () => process.env.VERCEL_ENV === "production" && process.env.SAVORA_DEPLOYMENT_MODE === "beta";
const storefrontRestaurant = cache((slug: string, locale: string) => getPublicRestaurant(slug, locale, { includeHero: false }));
const readCatalog = createPublicCatalogCache();

function resolveSlug(slug?: string) {
  return slug ? validateStorefrontSlug(slug) : isBeta() ? "savora-beta-demo" : localPreviewSlug();
}

function unavailable(error: unknown): never {
  if (error instanceof PublicMenuError && error.status === 404) notFound();
  throw error;
}

function getStorefrontRestaurant(slug: string, locale: string) {
  return storefrontRestaurant(slug, locale).catch(unavailable);
}

export async function restaurantMetadata(locale: string, slug?: string): Promise<Metadata> {
  try {
    const resolved = resolveSlug(slug);
    if (!resolved) return {};
    const restaurant = await storefrontRestaurant(resolved, locale);
    const title = restaurant.name + " | Savora";
    const description = restaurant.description?.trim() || (locale === "ar"
      ? "تصفّح قائمة المطعم على سافورا."
      : "Browse the restaurant menu on Savora.");
    return { title, description, openGraph: { title, description } };
  } catch (error) {
    if (error instanceof PublicMenuError) return {};
    throw error;
  }
}

function resolveRouteSlug(slug?: string) {
  try {
    return resolveSlug(slug);
  } catch (error) {
    if (slug && error instanceof PublicMenuError) notFound();
    throw error;
  }
}

export async function StorefrontLayout({ slug, children }: { slug?: string; children: ReactNode }) {
  const resolved = resolveRouteSlug(slug);
  if (!resolved) return children;
  const restaurant = await getStorefrontRestaurant(resolved, await getLocale());
  return <StorefrontFrame initialRestaurant={restaurant} basePath={slug || isBeta() ? storefrontPath(resolved) : ""}>{children}</StorefrontFrame>;
}

function CompletedPage({ restaurant, basePath, categories, children }: {
  restaurant: PublicRestaurant; basePath: string; categories?: PublicCategory[]; children: ReactNode;
}) {
  return <StorefrontPageScope restaurant={restaurant} basePath={basePath} categories={categories}>
    {children}
    <StorefrontFooter theme={resolveStorefrontTheme(restaurant)} />
  </StorefrontPageScope>;
}

function recoverCafePage(error: unknown, restaurant: PublicRestaurant) {
  if (resolveStorefrontTheme(restaurant) === "savora-cafe" &&
      error instanceof PublicMenuError && error.status !== 404) return null;
  return unavailable(error);
}

function CafeUnavailablePage({ restaurant, basePath }: { restaurant: PublicRestaurant; basePath: string }) {
  return <CompletedPage restaurant={restaurant} basePath={basePath}>
    <StorefrontContent page="cafe-unavailable" />
  </CompletedPage>;
}

async function CatalogPage({ page, restaurant, basePath, catalog }: {
  page: "home" | "menu";
  restaurant: PublicRestaurant;
  basePath: string;
  catalog: ReturnType<typeof getPublicCatalog>;
}) {
  const result = await catalog.catch((error) => recoverCafePage(error, restaurant));
  if (!result) return <CafeUnavailablePage restaurant={restaurant} basePath={basePath} />;
  const { categories, listing, featured, heroProduct } = result;
  if (page === "menu") return <CompletedPage restaurant={restaurant} basePath={basePath} categories={categories}>
    <StorefrontContent page="menu" initialProducts={listing.products} initialPagination={listing.pagination} featuredProducts={featured} />
  </CompletedPage>;

  const home = { ...restaurant, heroProduct: restaurant.heroProductSelected ? heroProduct : null };
  const content = <StorefrontContent page="home" initialProducts={listing.products} offers={featured} />;
  return <CompletedPage restaurant={home} basePath={basePath} categories={categories}>
    {resolveStorefrontTheme(home) === "savora-classic"
      ? <main><HeroSection restaurant={home} />{content}</main>
      : content}
  </CompletedPage>;
}

export async function StorefrontLoading({ compact = false }: { compact?: boolean } = {}) {
  const ar = (await getLocale()) === "ar";
  return <div data-storefront-loading role="status" aria-busy="true" className={`px-4 py-16 text-[color:var(--sf-text-muted)] sm:px-8 ${compact ? "" : "min-h-[100svh]"}`}>
    <div className="mx-auto max-w-7xl">
      <span className="block w-fit border-b-2 border-[color:var(--sf-primary)] pb-2 text-sm">{ar ? "جاري التحميل…" : "Loading…"}</span>
    </div>
  </div>;
}

export async function StorefrontView({ slug, page, productId }: {
  slug?: string; page: StorefrontPage; productId?: string;
}) {
  const resolved = resolveRouteSlug(slug);
  if (!resolved) return <main className="mx-auto max-w-2xl px-6 py-28 text-center text-[color:var(--text)]"><h1 className="text-3xl font-semibold">Storefront unavailable</h1><p className="mt-4 text-[color:var(--text-muted)]">Open a restaurant URL to browse its menu.</p></main>;
  const basePath = slug || isBeta() ? storefrontPath(resolved) : "";
  const locale = await getLocale();
  const restaurantRequest = getStorefrontRestaurant(resolved, locale);
  const catalog = page === "home" || page === "menu" ? readCatalog([resolved, locale, "catalog"],
    () => getPublicCatalog(resolved, locale)) : null;
  const detail = page === "product" && productId ? readCatalog([resolved, locale, "product", productId.toLowerCase()],
    () => getPublicProductDetail(resolved, productId, locale)) : null;
  // These requests start in parallel. A failed live tenant check can end this render early.
  void catalog?.catch(() => {});
  void detail?.catch(() => {});
  const restaurant = await restaurantRequest;

  if (catalog && (page === "home" || page === "menu")) {
    const canPaintHero = page === "home" && resolveStorefrontTheme(restaurant) === "savora-classic" &&
      (Boolean(safePublicImage(restaurant.heroImageUrl)) || restaurant.slug === "savora-beta-demo" || !restaurant.heroProductSelected);
    if (!canPaintHero) return await CatalogPage({ page, restaurant, basePath, catalog });

    // Paint the same above-the-fold hero while the catalog is pending. Reveal
    // the complete page and its footer in a single boundary.
    return <Suspense fallback={<StorefrontPageScope restaurant={restaurant} basePath={basePath}>
      <main><HeroSection restaurant={restaurant} /><StorefrontLoading compact /></main>
    </StorefrontPageScope>}>
      <CatalogPage page={page} restaurant={restaurant} basePath={basePath} catalog={catalog} />
    </Suspense>;
  }
  if (page === "product") {
    if (!detail) notFound();
    const result = await detail.catch((error) => recoverCafePage(error, restaurant));
    if (!result) return <CafeUnavailablePage restaurant={restaurant} basePath={basePath} />;
    const { product, category } = result;
    return <CompletedPage restaurant={restaurant} basePath={basePath} categories={[category]}><StorefrontContent page={page} product={product} /></CompletedPage>;
  }

  if (page === "cart" || page === "checkout") {
    const beta = isBeta();
    const checkoutAvailability = storefrontCheckoutAvailability(beta,
      process.env.SAVORA_BETA_CHECKOUT_ENABLED === "true", restaurant.deliverySettings.deliveryAvailable,
      restaurant.onlineOrderingEnabled, restaurant.checkoutAvailability);
    if (checkoutAvailability === "menu-only") redirect(`/${locale}${basePath}/menu`);
    return <CompletedPage restaurant={restaurant} basePath={basePath}>
      <StorefrontContent page={page} beta={beta} checkoutAvailability={checkoutAvailability} />
    </CompletedPage>;
  }
  return <CompletedPage restaurant={restaurant} basePath={basePath}><StorefrontContent page="about" /></CompletedPage>;
}
