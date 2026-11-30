import { storefrontUrl } from "./storefront-url.ts";

function xml(value: string) {
  return value.replace(/[<>&"']/g, (character) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character]!);
}

export function storefrontSitemap(origin: string, slug: string, productIds: string[]) {
  const paths = ["/", "/menu", "/about", ...productIds.map((id) => `/menu/${id}`)];
  const entries = ["en", "ar"].flatMap((locale) => paths.map((path) =>
    `<url><loc>${xml(storefrontUrl(origin, locale, slug, path))}</loc></url>`));
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join("")}</urlset>`;
}
