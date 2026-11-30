import { isAvailableRestaurantSlug } from "../../../shared/restaurant-slugs.mjs";

/** Locale-free paths for next-intl Link; absolute URLs for SEO, sharing and QR consumers. */
export function storefrontPath(slug: string, path = "/") {
  if (!isAvailableRestaurantSlug(slug)) throw new Error("Invalid restaurant address");
  const suffix = path === "/" ? "" : path.startsWith("/#") ? path.slice(1) : path;
  if (suffix && !suffix.startsWith("/") && !suffix.startsWith("#")) throw new Error("Invalid storefront path");
  return `/${slug.trim().toLowerCase()}${suffix}`;
}

export function storefrontUrl(origin: string, locale: string, slug: string, path = "/") {
  if (locale !== "en" && locale !== "ar") throw new Error("Invalid locale");
  return new URL(`/${locale}${storefrontPath(slug, path)}`, origin).href;
}

export function storefrontPage(segments: string[] = []) {
  const path = segments.join("/");
  if (!path) return "home";
  if (["menu", "cart", "checkout", "about"].includes(path)) return path as "menu" | "cart" | "checkout" | "about";
  if (segments.length === 2 && segments[0] === "menu" && /^[0-9a-fA-F]{24}$/.test(segments[1])) return "product";
  return null;
}
