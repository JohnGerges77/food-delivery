import { safePublicImage } from "./public-menu-presentation.ts";
import type { PublicProduct, PublicRestaurant } from "../services/public-menu.ts";

// Products come from this restaurant's featured catalog, never from another tenant.
export function menuHeroSources(restaurant: PublicRestaurant, featured: PublicProduct[]): string[] {
  const candidates = [restaurant.menuHeroImageUrl, restaurant.heroImageUrl,
    ...featured.filter(product => product.isFeatured).flatMap(product => [product.imageUrl, ...product.images])];
  return restaurantImageSources(restaurant.slug, candidates);
}

export function restaurantImageSources(slug: string, candidates: (string | null | undefined)[]): string[] {
  return [...new Set(candidates.map(safePublicImage).filter((src): src is string => {
    if (!src) return false;
    const path = new URL(src, "https://local.invalid").pathname;
    const tenantMedia = /^\/api\/public\/restaurants\/([^/]+)\/media\//.exec(path);
    return !tenantMedia || tenantMedia[1] === slug;
  }))];
}
