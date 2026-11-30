import { headers } from "next/headers";

export async function storefrontOrigin() {
  const configured = process.env.SAVORA_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined);
  if (configured) {
    const url = new URL(configured);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash) throw new Error("Invalid SAVORA_SITE_URL");
    return url.origin;
  }
  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  if (!host) throw new Error("Storefront origin is unavailable");
  const protocol = /^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https";
  return new URL(`${protocol}://${host}`).origin;
}
