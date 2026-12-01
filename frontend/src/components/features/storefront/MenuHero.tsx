"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { menuHeroSources } from "@/lib/menu-hero";
import type { PublicProduct } from "@/services/public-menu";
import { PublicProductImage } from "./PublicProductImage";
import { useStorefront } from "./StorefrontContext";
import styles from "./MenuHero.module.css";

export function MenuHero({ featuredProducts }: { featuredProducts: PublicProduct[] }) {
  const { restaurant } = useStorefront();
  const ar = useLocale() === "ar";
  const [failed, setFailed] = useState<string[]>([]);
  const src = menuHeroSources(restaurant, featuredProducts).find(value => !failed.includes(value)) ?? null;
  return <header className={styles.hero}>
    {src && <div className={styles.media} aria-hidden="true"><PublicProductImage src={src} alt="" sizes="100vw" className="object-cover" priority onError={() => setFailed(values => [...values, src])} /></div>}
    <div className={styles.content}><h1>{ar ? "المنيو" : "The menu"}</h1>{restaurant.description && <p><bdi>{restaurant.description}</bdi></p>}</div>
  </header>;
}
