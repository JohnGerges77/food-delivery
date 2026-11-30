import { getPublicProducts, getPublicRestaurant, PublicMenuError } from "@/services/public-menu";
import { storefrontOrigin } from "@/lib/storefront-origin";
import { storefrontSitemap } from "@/lib/storefront-sitemap";
import { isAvailableRestaurantSlug } from "../../../../../../../shared/restaurant-slugs.mjs";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  if (!["en", "ar"].includes(locale) || !isAvailableRestaurantSlug(slug)) return new Response(null, { status: 404 });
  try {
    // Enumerate only this active tenant's public menu. No private Admin listing or new API contract.
    await getPublicRestaurant(slug);
    const ids: string[] = [];
    for (let page = 1; page <= 100; page++) {
      const listing = await getPublicProducts(slug, page);
      ids.push(...listing.products.map(({ id }) => id));
      if (!listing.pagination.hasNext) {
        return new Response(storefrontSitemap(await storefrontOrigin(), slug, ids), {
          headers: { "Content-Type": "application/xml; charset=utf-8" },
        });
      }
    }
    return new Response(null, { status: 503 });
  } catch (error) {
    return new Response(null, { status: error instanceof PublicMenuError && error.status === 404 ? 404 : 503 });
  }
}
