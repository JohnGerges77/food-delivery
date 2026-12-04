"use client";

import Image from "next/image";
import { useState } from "react";
import { restaurantImageSources } from "@/lib/menu-hero";
import type { PublicRestaurant } from "@/services/public-menu";
import { StorefrontLink as Link } from "./StorefrontLink";
import styles from "./StorefrontBrand.module.css";

export function StorefrontBrand({ restaurant, href, className }: {
  restaurant: PublicRestaurant;
  href: string;
  className?: string;
}) {
  const [src] = restaurantImageSources(restaurant.slug, [restaurant.logoUrl]);
  const [failedSrc, setFailedSrc] = useState<string>();
  const name = restaurant.name;

  return <Link href={href} aria-label={name} data-storefront-brand className={`${className ?? ""} ${styles.link}`}>
    {src && src !== failedSrc ? (
      <span className={styles.logo} data-storefront-logo>
        <Image
          src={src}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 1024px) 176px, (min-width: 640px) 144px, 108px"
          className={styles.image}
          onError={() => setFailedSrc(src)}
        />
      </span>
    ) : <bdi className={styles.name}>{name}</bdi>}
  </Link>;
}
