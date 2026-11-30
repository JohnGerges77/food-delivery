import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StorefrontView, restaurantMetadata } from "@/components/features/storefront/StorefrontView";
import { storefrontPage, storefrontUrl } from "@/lib/storefront-url";
import { storefrontOrigin } from "@/lib/storefront-origin";
import { isAvailableRestaurantSlug } from "../../../../../../../shared/restaurant-slugs.mjs";

type Props = { params: Promise<{ locale: string; slug: string; segments?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug, segments = [] } = await params;
  const page = storefrontPage(segments);
  if (!isAvailableRestaurantSlug(slug) || !page) notFound();
  const origin = await storefrontOrigin();
  const path = segments.length ? `/${segments.join("/")}` : "/";
  const metadata = await restaurantMetadata(locale, slug);
  const canonical = storefrontUrl(origin, locale, slug, path);
  return {
    ...metadata,
    alternates: { canonical, languages: {
      en: storefrontUrl(origin, "en", slug, path), ar: storefrontUrl(origin, "ar", slug, path),
    } },
    openGraph: { ...metadata.openGraph, url: canonical },
    ...(page === "cart" || page === "checkout" ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function Page({ params }: Props) {
  const { slug, segments = [] } = await params;
  const page = storefrontPage(segments);
  if (!isAvailableRestaurantSlug(slug) || !page) notFound();
  return <StorefrontView slug={slug} page={page} productId={page === "product" ? segments[1] : undefined} />;
}
