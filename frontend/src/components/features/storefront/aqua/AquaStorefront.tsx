"use client";

import { ArrowRight, Clock3, Languages, Mail, MapPin, Phone, Search, ShoppingBag, Utensils, Waves } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { MenuOrderingPage } from "@/components/features/menu/MenuOrderingPage";
import { productDisplayPrice, publicMoney, safePublicImage } from "@/lib/public-menu-presentation";
import { menuHeroSources } from "@/lib/menu-hero";
import type { PublicPage, PublicProduct, PublicRestaurant } from "@/services/public-menu";
import { useCartStore } from "@/store/cart-store";
import { AboutImage } from "../AboutImage";
import { CartAttention } from "../CartAttention";
import { ProductImageGallery } from "../ProductImageGallery";
import { ProductMetadata } from "../ProductMetadata";
import { ProductPurchase } from "../ProductPurchase";
import { PublicProductImage } from "../PublicProductImage";
import { useStorefront } from "../StorefrontContext";
import type { ThemeFrameProps } from "../StorefrontFrame";
import { StorefrontLink as Link } from "../StorefrontLink";
import { StorefrontProductCard } from "../StorefrontProductCard";
import styles from "./AquaStorefront.module.css";

function Brand({ restaurant }: { restaurant: PublicRestaurant }) {
  const name = restaurant.branding.brandName || restaurant.name;
  return <span className={styles.brand}>
    {safePublicImage(restaurant.logoUrl)
      ? <span className={styles.brandImage}><PublicProductImage src={restaurant.logoUrl} alt="" sizes="44px" className="object-contain" /></span>
      : <Waves aria-hidden="true" className={styles.brandMark} />}
    <span>{name}</span>
  </span>;
}

function AquaNavbar() {
  const { restaurant, href, orderingEnabled } = useStorefront();
  const locale = useLocale();
  const t = useTranslations("navigation");
  const pathname = usePathname();
  const nextLocale = locale === "ar" ? "en" : "ar";
  const count = useCartStore(state => state.tenantSlug === restaurant.slug
    ? state.items.reduce((sum, item) => sum + item.quantity, 0) : 0);
  const links = [
    ["/", t("home")], ["/menu", t("menu")], ["/about", t("about")],
    ["/about#contact", t("contact")],
  ];

  return <header className={styles.header}>
    <nav className={styles.nav} aria-label={locale === "ar" ? "التنقل الرئيسي" : "Main navigation"}>
      <Link href={href()} className={styles.wordmark}><Brand restaurant={restaurant} /></Link>
      <div className={styles.navLinks}>
        {links.filter(([path]) => path !== "/about#contact" || contactAvailable(restaurant)).map(([path, label]) => {
          const target = href(path);
          const active = !path.includes("#") && (pathname === target || (path === "/menu" && pathname.startsWith(target + "/")));
          return <Link key={path} href={target} aria-current={active ? "page" : undefined}>{label}</Link>;
        })}
      </div>
      <div className={styles.navActions}>
        <Link href={pathname} locale={nextLocale} className={styles.language}
          aria-label={t("switchLanguage", { language: t(`languages.${nextLocale}`) })}>
          <Languages size={18} aria-hidden="true" /><span>{nextLocale === "ar" ? "العربية" : "EN"}</span>
        </Link>
        {orderingEnabled && <Link href={href("/cart")} className={styles.cart}
          aria-label={`${t("viewCart")}: ${count}`} aria-current={pathname === href("/cart") ? "page" : undefined}>
          <CartAttention><ShoppingBag size={21} aria-hidden="true" /><span className={styles.count}>{count}</span></CartAttention>
        </Link>}
      </div>
    </nav>
  </header>;
}

function Arrow() {
  return <ArrowRight className={styles.arrow} size={18} aria-hidden="true" />;
}

function Wave() {
  return <svg className={styles.wave} viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true">
    <path className={styles.waveFar} d="M0 22C190 94 322 65 488 42S780 17 978 41s305 30 462-19v58H0Z" />
    <path className={styles.waveNear} d="M0 41c183 60 327 30 498 8s295-20 471 4 311 19 471-12v39H0Z" />
    <path className={styles.waveSurface} d="M0 56c184 47 327 25 493 10S783 41 974 62s322 22 466-8v26H0Z" />
  </svg>;
}

function heroSource(restaurant: PublicRestaurant, products: PublicProduct[] = []) {
  const product = restaurant.heroProductSelected ? restaurant.heroProduct : products.find(item => safePublicImage(item.imageUrl || item.images[0]));
  return safePublicImage(restaurant.heroImageUrl) || safePublicImage(product?.imageUrl || product?.images[0]);
}

function Banner({ kind, title, description, src, children, onImageError, compactFallback = false }: {
  kind: "home" | "interior"; title: string; description?: string | null; src: string | null; children?: ReactNode; onImageError?: () => void; compactFallback?: boolean;
}) {
  return <header className={`${styles.banner} ${kind === "home" ? styles.homeBanner : styles.interiorBanner} ${compactFallback ? styles.compactFallback : ""}`}>
    <div className={styles.bannerMedia} aria-hidden="true">{src &&
      <PublicProductImage src={src} alt="" sizes="(min-width: 768px) 68vw, 100vw" className="object-cover" priority onError={onImageError} />}</div>
    <div className={styles.bannerShade} />
    <div className={styles.bannerInner}>
      <h1>{title}</h1>
      {description && <p><bdi>{description}</bdi></p>}
      {children}
    </div>
    <Wave />
  </header>;
}

function contactAvailable(restaurant: PublicRestaurant) {
  return Boolean(restaurant.address || restaurant.openingHours || restaurant.phone ||
    restaurant.contactEmail || Object.values(restaurant.socialLinks).some(Boolean));
}

function ContactFacts({ delivery = false }: { delivery?: boolean }) {
  const { restaurant } = useStorefront();
  const ar = useLocale() === "ar";
  const { address, openingHours, phone, contactEmail, socialLinks, deliverySettings } = restaurant;
  const phoneTarget = phone?.replace(/[^+\d]/g, "");
  const facts = [
    { icon: MapPin, label: ar ? "العنوان" : "Address", value: address },
    { icon: Clock3, label: ar ? "ساعات العمل" : "Opening hours", value: openingHours, ltr: /^\s*[0-9]/.test(openingHours ?? "") },
    { icon: Phone, label: ar ? "الهاتف" : "Phone", value: phone, target: phoneTarget ? "tel:" + phoneTarget : null, ltr: true },
    { icon: Mail, label: ar ? "البريد الإلكتروني" : "Email", value: contactEmail, target: contactEmail ? "mailto:" + contactEmail : null, ltr: true },
    ...(delivery && deliverySettings.deliveryAvailable && deliverySettings.estimatedDeliveryTime
      ? [{ icon: ShoppingBag, label: ar ? "وقت التوصيل" : "Estimated delivery", value: deliverySettings.estimatedDeliveryTime }] : []),
  ];
  const socials = [["WhatsApp", socialLinks.whatsapp], ["Instagram", socialLinks.instagram], ["Facebook", socialLinks.facebook]];
  return <div className={styles.contactFacts}>
    <dl>{facts.filter(fact => fact.value).map(({ icon: Icon, label, value, target, ltr }) =>
      <div key={label} className={styles.fact}>
        <dt><span><Icon size={22} aria-hidden="true" /></span>{label}</dt>
        <dd dir={ltr ? "ltr" : undefined}>{target ? <a href={target}>{value}</a> : value}</dd>
      </div>)}</dl>
    {socials.some(([, url]) => url) && <div className={styles.socials}>
      {socials.map(([label, url]) => url && <a key={label} href={url} target="_blank" rel="noreferrer">{label}</a>)}
    </div>}
  </div>;
}

export function AquaHome({ restaurant, initialProducts, offers }: {
  restaurant: PublicRestaurant; initialProducts: PublicProduct[]; offers: PublicProduct[];
}) {
  const locale = useLocale();
  const ar = locale === "ar";
  const { categories, href, orderingEnabled } = useStorefront();
  const router = useRouter();
  const featured = offers.filter(product => product.isFeatured).slice(0, 4);
  const categoryNames = new Map(categories.map(category => [category.id, category.name]));
  const categoryImages = new Map<string, string>();
  for (const product of initialProducts) {
    const src = safePublicImage(product.imageUrl || product.images[0]);
    if (src && !categoryImages.has(product.categoryId)) categoryImages.set(product.categoryId, src);
  }
  const delivery = orderingEnabled && restaurant.deliverySettings.deliveryAvailable && restaurant.deliverySettings.estimatedDeliveryTime;
  return <main>
    <Banner kind="home" title={restaurant.name} description={restaurant.description} src={heroSource(restaurant, initialProducts)}>
      <div className={styles.heroActions}>
        <Link href={href("/menu")} className={styles.action}><Utensils size={19} aria-hidden="true" />{ar ? "تصفح المنيو" : "Explore menu"}</Link>
        <Link href={href("/about")} className={styles.ghost}>{ar ? "عن المطعم" : "About us"}<Arrow /></Link>
      </div>
    </Banner>
    <div className={styles.homeCatalog}>
      <form className={styles.quickSearch} action={`/${locale}${href("/menu")}`} onSubmit={event => {
        event.preventDefault();
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(event.currentTarget)) {
          if (typeof value === "string" && value.trim()) params.set(key, value.trim());
        }
        router.push(href(params.size ? "/menu?" + params : "/menu"));
      }}>
        <label><Search size={20} aria-hidden="true" /><span className="sr-only">{ar ? "ابحث في المنيو" : "Search the menu"}</span>
          <input name="q" type="search" maxLength={160} placeholder={ar ? "ابحث في المنيو…" : "Search the menu…"} />
        </label>
        {categories.length > 0 && <label className={styles.searchCategory}><span className="sr-only">{ar ? "القسم" : "Category"}</span>
          <select name="category" defaultValue=""><option value="">{ar ? "كل الأقسام" : "All categories"}</option>
            {categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>}
        <button type="submit" className={styles.action}>{ar ? "بحث" : "Search"}</button>
      </form>
      {categories.length > 0 && <section className={styles.categoryGrid} aria-label={ar ? "أقسام المنيو" : "Menu categories"}>
        {categories.slice(0, 4).map(category => {
          const src = safePublicImage(category.imageUrl) || categoryImages.get(category.id);
          return <Link key={category.id} className={styles.categoryTile} href={href("/menu?category=" + encodeURIComponent(category.id))}>
            {src && <span className={styles.categoryMedia} aria-hidden="true"><PublicProductImage src={src} alt="" sizes="(min-width: 1024px) 25vw, 50vw" className="object-cover" variant="small" /></span>}
            <span className={styles.categoryCopy}><span>{category.name}</span><Arrow /></span>
          </Link>;
        })}
      </section>}
    </div>
    {featured.length > 0 && <section className={styles.featured}>
      <div className={styles.sectionHeading}>
        <h2>{ar ? "أطباق مميزة" : "Featured dishes"}</h2>
        <Link href={href("/menu")}>{ar ? "كل الأطباق" : "Full menu"}<Arrow /></Link>
      </div>
      <div className={styles.featuredGrid}>
        {featured.map(product => <StorefrontProductCard key={product.id} product={product} categoryName={categoryNames.get(product.categoryId)} />)}
      </div>
    </section>}
    {(contactAvailable(restaurant) || delivery) && <section id="contact" className={styles.homeContact}>
      <h2>{ar ? "معلومات المطعم" : "Restaurant information"}</h2>
      <ContactFacts delivery={Boolean(delivery)} />
    </section>}
  </main>;
}

export function AquaMenu({ initialProducts, initialPagination, featuredProducts = [] }: { initialProducts: PublicProduct[]; initialPagination: PublicPage | null; featuredProducts?: PublicProduct[] }) {
  const ar = useLocale() === "ar";
  const { restaurant } = useStorefront();
  const search = useSearchParams();
  const category = search.get("category") ?? "all";
  const query = (search.get("q") ?? "").slice(0, 160);
  const sources = menuHeroSources(restaurant, featuredProducts);
  const [failedSources, setFailedSources] = useState<string[]>([]);
  const src = sources.find(source => !failedSources.includes(source)) ?? null;
  return <div className={styles.menu}>
    <MenuOrderingPage key={JSON.stringify([category, query])} aqua={{ category, query }}
      intro={<Banner kind="interior" title={ar ? "المنيو" : "Our menu"} description={restaurant.description} src={src} compactFallback onImageError={() => { if (src) setFailedSources(failed => [...failed, src]); }} />}
      initialProducts={initialProducts} initialPagination={initialPagination} />
  </div>;
}

export function AquaProduct({ product }: { product: PublicProduct }) {
  const locale = useLocale();
  const ar = locale === "ar";
  const { restaurant, categories, href } = useStorefront();
  const category = categories.find(item => item.id === product.categoryId);
  return <main className={styles.product}>
    <Link className={styles.back} href={href("/menu")}><Arrow />{ar ? "العودة للمنيو" : "Back to menu"}</Link>
    <article className={styles.productLayout}>
      <div className={styles.productPhoto}><ProductImageGallery product={product} sizes="(min-width: 800px) 48vw, 100vw" className="object-cover" /></div>
      <div className={styles.productCopy}>
        {category && <p className={styles.categoryName}>{category.name}</p>}
        <h1>{product.name}</h1>
        {product.description && <p>{product.description}</p>}
        <div className={styles.productPrice}>
          <strong>{productDisplayPrice(product, restaurant.currency, locale)}</strong>
          {!product.variants?.length && product.oldPrice != null && product.oldPrice > product.price &&
            <del>{publicMoney(product.oldPrice, restaurant.currency, locale)}</del>}
        </div>
        <ProductMetadata product={product} locale={locale} />
        <ProductPurchase product={product} buttonClassName={styles.action} quantitySelector />
      </div>
    </article>
  </main>;
}

export function AquaAbout() {
  const ar = useLocale() === "ar";
  const { restaurant, href } = useStorefront();
  const hasContact = contactAvailable(restaurant);
  return <main>
    <Banner kind="interior" title={ar ? "عن المطعم" : "About the restaurant"} src={heroSource(restaurant)} />
    <div className={styles.about}>
      <section className={`${styles.story} ${hasContact ? styles.withContact : ""}`}>
        <div>
          <h2>{restaurant.name}</h2>
          {restaurant.description && <p><bdi>{restaurant.description}</bdi></p>}
          <Link className={styles.action} href={href("/menu")}>{ar ? "تصفح المنيو" : "Browse menu"}<Arrow /></Link>
        </div>
        {hasContact && <section id="contact" className={styles.contact}>
          <h3>{ar ? "تواصل معنا" : "Contact & visits"}</h3><ContactFacts />
        </section>}
      </section>
      <div className={styles.aboutPhoto}><AboutImage src={restaurant.aboutImageUrl} name={restaurant.name} /></div>
      <div className={styles.aboutCta}>
        <Utensils size={27} aria-hidden="true" />
        <h2>{ar ? "اكتشف أطباقنا" : "Explore the menu"}</h2>
        <Link className={styles.action} href={href("/menu")}>{ar ? "عرض المنيو" : "View menu"}<Arrow /></Link>
      </div>
    </div>
  </main>;
}

export function AquaFooter() {
  const ar = useLocale() === "ar";
  const t = useTranslations("navigation");
  const { restaurant, href, orderingEnabled } = useStorefront();
  return <footer className={styles.footer}>
    <div className={styles.footerInner}>
      <div className={styles.footerMain}>
        <div><Link href={href()}><Brand restaurant={restaurant} /></Link>{restaurant.description && <p><bdi>{restaurant.description}</bdi></p>}</div>
        <nav aria-label={ar ? "روابط المطعم" : "Restaurant links"}>
          <Link href={href("/")}>{t("home")}</Link>
          <Link href={href("/menu")}>{t("menu")}</Link>
          <Link href={href("/about")}>{t("about")}</Link>
          {contactAvailable(restaurant) && <Link href={href("/about#contact")}>{t("contact")}</Link>}
          {orderingEnabled && <Link href={href("/cart")}>{ar ? "السلة" : "Cart"}</Link>}
        </nav>
        <Waves aria-hidden="true" className={styles.footerMark} strokeWidth={.9} />
      </div>
      <div className={styles.footerBottom}><span>{restaurant.name}</span><span>{ar ? "مدعوم من سافورا" : "Powered by Savora"}</span></div>
    </div>
  </footer>;
}

export function AquaFrame({ children, className, ...scope }: ThemeFrameProps) {
  return <div {...scope} className={`${className ?? ""} ${styles.root}`}><AquaNavbar />{children}</div>;
}
