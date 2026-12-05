"use client";

import Image from "next/image";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, Clock3, Mail, MapPin, Phone, UtensilsCrossed } from "lucide-react";
import { restaurantImageSources } from "@/lib/menu-hero";
import { useStorefront } from "./StorefrontContext";
import { StorefrontLink } from "./StorefrontLink";
import styles from "./StorefrontAbout.module.css";

export function StorefrontAbout({ home = false, showContact = true }: { home?: boolean; showContact?: boolean }) {
  const { restaurant, href } = useStorefront();
  const ar = useLocale() === "ar";
  const t = useTranslations("storefront");
  const [src] = restaurantImageSources(restaurant.slug, [restaurant.aboutImageUrl]);
  const [failedSrc, setFailedSrc] = useState<string>();
  const phoneNumber = restaurant.phone?.replace(/[^+\d]/g, "");
  const facts = [
    { label: ar ? "ساعات العمل" : "Opening hours", value: restaurant.openingHours, icon: Clock3 },
    { label: ar ? "العنوان" : "Address", value: restaurant.address, icon: MapPin },
    { label: ar ? "الهاتف" : "Phone", value: restaurant.phone, icon: Phone, target: phoneNumber ? `tel:${phoneNumber}` : undefined },
    { label: ar ? "البريد الإلكتروني" : "Email", value: restaurant.contactEmail, icon: Mail, target: restaurant.contactEmail ? `mailto:${restaurant.contactEmail}` : undefined },
  ].filter(({ value }) => value?.trim());
  const socials = [
    { label: "WhatsApp", url: restaurant.socialLinks.whatsapp },
    { label: "Instagram", url: restaurant.socialLinks.instagram },
    { label: "Facebook", url: restaurant.socialLinks.facebook },
  ].filter((link): link is { label: string; url: string } => Boolean(link.url && /^https?:\/\//i.test(link.url)));

  const content = <div className={styles.page}>
    <section className={styles.about} data-storefront-about data-with-image={Boolean(src)} aria-labelledby="restaurant-about-title">
      <div className={styles.copy}>
        <p className={styles.eyebrow}>{t("aboutLabel")}</p>
        {home ? <h2 className={styles.title} id="restaurant-about-title">
          <bdi>{restaurant.name}</bdi><span>{ar ? "تعرّف علينا" : "About Us"}</span>
        </h2> : <h1 className={styles.title} id="restaurant-about-title">
          <bdi>{restaurant.name}</bdi><span>{t("getToKnowUs")}</span>
        </h1>}
        {restaurant.description?.trim() && <p className={styles.description} dir="auto">{restaurant.description}</p>}
        <div className={styles.information} id={home ? undefined : "contact"}>
          {showContact && <h2 className={styles.detailsHeading}>{t("businessInfo")}</h2>}
          <StorefrontLink className={styles.menuLink} href={href("/menu")} data-about-menu>
            <UtensilsCrossed size={19} aria-hidden="true" />
            {t("exploreMenu")}
            <ArrowRight size={17} aria-hidden="true" className={styles.arrow} />
          </StorefrontLink>
          {home && <StorefrontLink className={styles.aboutLink} href={href("/about")}>
            {ar ? "المزيد عنا" : "More about us"}<ArrowRight size={17} aria-hidden="true" className={styles.arrow} />
          </StorefrontLink>}
          {showContact && facts.length > 0 && <dl className={styles.facts}>
            {facts.map(({ label, value, target, icon: Icon }) => <div className={styles.fact} key={label} data-about-fact>
              <dt><Icon size={19} aria-hidden="true" />{label}</dt>
              <dd>{target ? <a href={target}><bdi>{value}</bdi></a> : <bdi>{value}</bdi>}</dd>
            </div>)}
          </dl>}
          {showContact && socials.length > 0 && <div className={styles.socials}>
            {socials.map(({ label, url }) => <a key={label} href={url} target="_blank" rel="noopener noreferrer">{label}</a>)}
          </div>}
        </div>
      </div>
      {src && <div className={styles.media} data-about-image aria-hidden="true">
        {src !== failedSrc && <Image
          src={src}
          alt=""
          fill
          unoptimized
          sizes="(min-width: 960px) 48vw, 100vw"
          className={styles.photo}
          onError={() => setFailedSrc(src)}
        />}
      </div>}
    </section>
  </div>;
  return home ? content : <main className={styles.standalone}>{content}</main>;
}
