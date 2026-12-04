"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { StorefrontLink as Link } from "@/components/features/storefront/StorefrontLink";
import { routes } from "@/lib/routes";
import { safePublicImage } from "@/lib/public-menu-presentation";
import type { PublicRestaurant } from "@/services/public-menu";
import { useStorefront } from "@/components/features/storefront/StorefrontContext";
import styles from "./HeroSection.module.css";

const demoPhoto = "/savora-hero-wide.webp";
const demoMobilePhoto = "/savora-hero-mobile-v1.webp";

export function HeroSection({ restaurant }: { restaurant: PublicRestaurant }) {
  const { href, orderingEnabled } = useStorefront();
  const ar = useLocale() === "ar";
  const t = useTranslations("storefront");
  const [failedPhotos, setFailedPhotos] = useState<string[]>([]);
  const photos = [
    safePublicImage(restaurant.heroImageUrl),
    restaurant.slug === "savora-beta-demo" ? demoPhoto : null,
    safePublicImage(restaurant.heroProduct?.imageUrl || restaurant.heroProduct?.images[0]),
  ];
  const photo = photos.find((url) => url && !failedPhotos.includes(url));
  const delivery = restaurant.deliverySettings.deliveryAvailable;

  return (
    <section className={styles.hero} data-classic-hero data-photo-layout={photos.some(Boolean) ? "" : undefined}
      data-photo={photo === demoPhoto ? "demo" : photo ? "tenant" : undefined}>
      {photo && <div className={styles.visual} aria-hidden="true">
        {photo === demoPhoto ? <picture>
          <source media="(max-width: 899px)" srcSet={demoMobilePhoto} />
          {/* The two files are pre-sized and served directly, including on Vercel. */}
          <img src={demoPhoto} alt="" width={1920} height={819} fetchPriority="high" decoding="async"
            onError={() => setFailedPhotos((current) => [...current, photo])} />
        </picture> : <Image key={photo} src={photo} alt="" fill sizes="100vw"
          unoptimized fetchPriority="high" loading="eager"
          onError={() => setFailedPhotos((current) => [...current, photo])} />}
      </div>}
      <div className={styles.inner}>
        <div className={styles.copy}>
          <h1 dir="auto">{restaurant.name}</h1>
          <p className={styles.headline}>{t("menuWelcome")}</p>
          {restaurant.description?.trim() && <p className={styles.description} dir="auto">{restaurant.description}</p>}
          <div className={styles.actions}>
            <Link className={styles.menu} href={href(routes.menu)}>{t("exploreMenu")}</Link>
            <Link className={styles.about} href={href(routes.about)}>{ar ? "من نحن" : "About Us"}</Link>
          </div>
          <dl className={styles.details}>
            <div><dt>{ar ? "العملة" : "Currency"}</dt><dd>{restaurant.currency}</dd></div>
            {restaurant.openingHours?.trim() && <div>
              <dt>{ar ? "ساعات العمل" : "Opening hours"}</dt><dd><bdi>{restaurant.openingHours}</bdi></dd>
            </div>}
            {orderingEnabled && <div><dt>{ar ? "التوصيل" : "Delivery"}</dt><dd>{ar
              ? (delivery ? "متاح" : "غير متاح") : (delivery ? "Available" : "Unavailable")}</dd></div>}
          </dl>
        </div>
      </div>
    </section>
  );
}
