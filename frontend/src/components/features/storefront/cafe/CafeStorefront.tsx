"use client";

import { ArrowRight, Clock3, Mail, MapPin, MessageCircle, Phone, ShoppingBag } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { MenuOrderingPage } from "@/components/features/menu/MenuOrderingPage";
import { usePathname, useRouter } from "@/i18n/navigation";
import { menuHeroSources, restaurantImageSources } from "@/lib/menu-hero";
import { productDisplayPrice, publicMoney, safePublicImage } from "@/lib/public-menu-presentation";
import type { PublicPage, PublicProduct, PublicRestaurant } from "@/services/public-menu";
import { useCartStore } from "@/store/cart-store";
import { CartAttention } from "../CartAttention";
import { ProductImageGallery } from "../ProductImageGallery";
import { ProductPurchase } from "../ProductPurchase";
import { PublicProductImage } from "../PublicProductImage";
import { useStorefront } from "../StorefrontContext";
import type { ThemeFrameProps } from "../StorefrontFrame";
import { StorefrontLink as Link } from "../StorefrontLink";
import styles from "./CafeStorefront.module.css";

function Arrow() {
  return <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" className={styles.arrow} />;
}

function Brand({ restaurant, href }: { restaurant: PublicRestaurant; href: string }) {
  const [src] = restaurantImageSources(restaurant.slug, [restaurant.logoUrl]);
  const [failed, setFailed] = useState<string | null>(null);
  return <Link href={href} className={styles.brand}>
    {src && src !== failed && <span className={styles.logo} aria-hidden="true">
      <PublicProductImage src={src} alt="" sizes="48px" variant="small" className={styles.logoImage}
        onError={() => setFailed(src)} />
    </span>}
    <bdi>{restaurant.branding.brandName?.trim() || restaurant.name}</bdi>
  </Link>;
}

function CafeNavbar() {
  const locale = useLocale();
  const ar = locale === "ar";
  const t = useTranslations("navigation");
  const pathname = usePathname();
  const { restaurant, href, orderingEnabled } = useStorefront();
  const count = useCartStore((state) => state.tenantSlug === restaurant.slug
    ? state.items.reduce((sum, item) => sum + item.quantity, 0) : 0);
  const links = [{ path: "/", label: t("home") }, { path: "/menu", label: t("menu") }, { path: "/about", label: t("about") }];

  return <header data-storefront-header className={styles.nav}>
    <div className={styles.navInner}>
      <Brand restaurant={restaurant} href={href("/")} />
      <nav aria-label={ar ? "التنقل الرئيسي" : "Main navigation"} className={styles.navLinks}>
        {links.map(({ path, label }) => {
          const target = href(path);
          const active = pathname === target || (path === "/menu" && pathname.startsWith(target + "/"));
          return <Link key={path} href={target} aria-current={active ? "page" : undefined}>{label}</Link>;
        })}
      </nav>
      <div className={styles.navActions}>
        <Link className={styles.locale} href={pathname} locale={ar ? "en" : "ar"}
          aria-label={t("switchLanguage", { language: t(ar ? "languages.en" : "languages.ar") })}>
          {ar ? "EN" : "عربي"}
        </Link>
        {orderingEnabled && <Link className={styles.cart} href={href("/cart")}
          aria-label={t("viewCart") + ": " + count}
          aria-current={pathname === href("/cart") || pathname === href("/checkout") ? "page" : undefined}>
          <ShoppingBag size={18} aria-hidden="true" />
          <span className={styles.cartLabel}>{t("cart")}</span>
          <CartAttention><bdi className={styles.cartCount}>{count}</bdi></CartAttention>
        </Link>}
      </div>
    </div>
  </header>;
}

function BrowseMenu({ href }: { href: string }) {
  const ar = useLocale() === "ar";
  return <Link href={href} className={styles.action}>{ar ? "تصفح المنيو" : "Browse menu"}<Arrow /></Link>;
}

function CafeHero({ page, title, description, sources, children }: {
  page: "home" | "menu" | "about";
  title: string;
  description?: string | null;
  sources: string[];
  children?: ReactNode;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const src = sources.find((source) => !failed.includes(source));
  return <header className={styles.hero} data-cafe-hero={page} data-has-photo={Boolean(src)}>
    {src && <div className={styles.heroMedia} aria-hidden="true">
      <PublicProductImage key={src} src={src} alt="" priority className={styles.heroPhoto}
        sizes="(min-width: 768px) 57vw, 100vw" onError={() => setFailed((images) => [...images, src])} />
    </div>}
    <div className={styles.heroInner}>
      <div className={styles.heroCopy}>
        <h1><bdi>{title}</bdi></h1>
        {description?.trim() && <p><bdi>{description}</bdi></p>}
        {children}
      </div>
    </div>
  </header>;
}

function FeaturedProducts({ products }: { products: PublicProduct[] }) {
  const locale = useLocale();
  const ar = locale === "ar";
  const { restaurant, href } = useStorefront();
  if (!products.length) return null;

  return <section className={styles.featured} aria-labelledby="cafe-featured">
    <div className={styles.sectionHeading}>
      <h2 id="cafe-featured">{ar ? "من أطباقنا المميزة" : "Featured from the menu"}</h2>
      <Link href={href("/menu")} className={styles.textLink}>{ar ? "المنيو كاملة" : "Full menu"}<Arrow /></Link>
    </div>
    <ul className={styles.featuredGrid}>
      {products.map((product) => <li key={product.id}>
        <Link className={styles.featuredLink} href={href("/menu/" + product.id)}>
          <span className={styles.featuredPhoto} aria-hidden="true">
            <PublicProductImage src={product.imageUrl || product.images[0]} alt="" variant="small"
              sizes="(min-width: 768px) 18vw, 42vw" className={styles.photo} />
          </span>
          <span className={styles.featuredName}><bdi>{product.name}</bdi></span>
          <span className={styles.featuredPrice}><bdi>{productDisplayPrice(product, restaurant.currency, locale)}</bdi></span>
        </Link>
      </li>)}
    </ul>
  </section>;
}

export function CafeHome({ restaurant, offers }: { restaurant: PublicRestaurant; offers: PublicProduct[] }) {
  const ar = useLocale() === "ar";
  const { categories, href } = useStorefront();
  const featured = offers.filter((product) => product.isFeatured).slice(0, 3);
  // Reuse the tenant-media guard and keep an explicitly selected hero product as a fallback.
  const selected = restaurant.heroProduct;
  const sources = restaurantImageSources(restaurant.slug,
    [restaurant.heroImageUrl, selected?.imageUrl, ...(selected?.images ?? [])]);

  return <main>
    <div className={styles.homeStage}>
      <CafeHero page="home" title={restaurant.name} description={restaurant.description} sources={sources}>
        <BrowseMenu href={href("/menu")} />
      </CafeHero>
      <FeaturedProducts products={featured} />
    </div>
    {categories.length > 0 && <section className={styles.categories} aria-labelledby="cafe-categories">
      <div className={styles.sectionHeading}>
        <h2 id="cafe-categories">{ar ? "أقسام المنيو" : "Explore the menu"}</h2>
      </div>
      <ul className={styles.categoryList}>
        {categories.map((category) => <li key={category.id}>
          <Link href={href("/menu?category=" + encodeURIComponent(category.id))}>
            <bdi>{category.name}</bdi><Arrow />
          </Link>
        </li>)}
      </ul>
    </section>}
    <CafeContact restaurant={restaurant} home />
  </main>;
}

function CafeContact({ restaurant, home = false }: { restaurant: PublicRestaurant; home?: boolean }) {
  const ar = useLocale() === "ar";
  const { href } = useStorefront();
  const phone = restaurant.phone?.replace(/[^+\d]/g, "");
  const facts = [
    { label: ar ? "ساعات العمل" : "Opening hours", value: restaurant.openingHours, icon: Clock3 },
    { label: ar ? "العنوان" : "Address", value: restaurant.address, icon: MapPin },
    { label: ar ? "الهاتف" : "Phone", value: phone ? restaurant.phone : null, url: "tel:" + phone, icon: Phone },
    { label: ar ? "البريد الإلكتروني" : "Email", value: restaurant.contactEmail, url: "mailto:" + restaurant.contactEmail, icon: Mail },
  ].filter(({ value }) => value?.trim());
  const socials = [
    { label: "WhatsApp", url: restaurant.socialLinks.whatsapp },
    { label: "Instagram", url: restaurant.socialLinks.instagram },
    { label: "Facebook", url: restaurant.socialLinks.facebook },
  ].filter((link): link is { label: string; url: string } => Boolean(link.url && /^https?:\/\//i.test(link.url)));
  const hasContact = facts.length > 0 || socials.length > 0;
  const hasStory = !home && Boolean(restaurant.description?.trim());
  if (!hasContact && !hasStory) return <span id="contact" />;

  return <section className={styles.contact} id="contact" data-home-contact={home} data-has-story={hasStory} data-has-contact={hasContact}>
    {hasStory && <div className={styles.story}>
      <h2>{ar ? "عن المطعم" : "The restaurant"}</h2>
      <p>{restaurant.description}</p>
    </div>}
    {hasContact && <div className={styles.contactCard}>
      <div className={styles.sectionHeading}>
        <h2>{ar ? "تواصل معنا" : "Get in touch"}</h2>
        {home && <Link href={href("/about")} className={styles.textLink}>{ar ? "عن المطعم" : "About"}<Arrow /></Link>}
      </div>
      {facts.length > 0 && <dl className={styles.facts}>
        {facts.map(({ label, value, url, icon: Icon }) => <div key={label}>
          <dt><Icon size={18} aria-hidden="true" />{label}</dt>
          <dd>{url ? <a href={url}><bdi>{value}</bdi></a> : <bdi>{value}</bdi>}</dd>
        </div>)}
      </dl>}
      {socials.length > 0 && <div className={styles.socials}>
        {socials.map(({ label, url }) => <a key={label} href={url} target="_blank" rel="noopener noreferrer">
          {label === "WhatsApp" && <MessageCircle size={17} aria-hidden="true" />}{label}
        </a>)}
      </div>}
    </div>}
  </section>;
}

export function CafeMenu({ initialProducts, initialPagination, featuredProducts }: {
  initialProducts: PublicProduct[]; initialPagination: PublicPage; featuredProducts: PublicProduct[];
}) {
  const ar = useLocale() === "ar";
  const { restaurant } = useStorefront();
  const params = useSearchParams();
  const category = params.get("category") ?? "all";
  return <div className={styles.menu}>
    <MenuOrderingPage key={category} initialProducts={initialProducts} initialPagination={initialPagination}
      cafe={{ category }}
      intro={<CafeHero key={restaurant.slug} page="menu" title={ar ? "المنيو" : "The menu"}
        description={restaurant.name} sources={menuHeroSources(restaurant, featuredProducts)} />} />
  </div>;
}

export function CafeProduct({ product }: { product: PublicProduct }) {
  const locale = useLocale();
  const ar = locale === "ar";
  const { restaurant, categories, href } = useStorefront();
  const category = categories.find(({ id }) => id === product.categoryId);
  const hasImage = [product.imageUrl, ...product.images].some(safePublicImage);

  return <main className={styles.product}>
    <Link href={href("/menu")} className={styles.back}><Arrow />{ar ? "العودة للمنيو" : "Back to menu"}</Link>
    <article className={styles.productLayout} data-has-photo={hasImage}>
      {hasImage && <div className={styles.productPhoto}>
        <ProductImageGallery product={product} sizes="(min-width: 768px) 51vw, 100vw" className={styles.photo} />
      </div>}
      <div className={styles.productCopy}>
        {category && <Link href={href("/menu?category=" + encodeURIComponent(category.id))} className={styles.textLink}>{category.name}</Link>}
        <h1><bdi>{product.name}</bdi></h1>
        {product.description && <p>{product.description}</p>}
        <div className={styles.productPrice}>
          <strong><bdi>{productDisplayPrice(product, restaurant.currency, locale)}</bdi></strong>
          {!product.variants?.length && product.oldPrice != null && product.oldPrice > product.price &&
            <del><bdi>{publicMoney(product.oldPrice, restaurant.currency, locale)}</bdi></del>}
        </div>
        <ProductPurchase key={product.id} product={product} buttonClassName={styles.action} />
      </div>
    </article>
  </main>;
}

export function CafeAbout() {
  const ar = useLocale() === "ar";
  const { restaurant, href } = useStorefront();
  const sources = restaurantImageSources(restaurant.slug, [restaurant.aboutImageUrl]);
  return <main>
    <CafeHero page="about" title={ar ? "من نحن" : "About us"} description={restaurant.name} sources={sources}>
      <BrowseMenu href={href("/menu")} />
    </CafeHero>
    <CafeContact restaurant={restaurant} />
  </main>;
}

export function CafeUnavailable() {
  const ar = useLocale() === "ar";
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <main data-storefront-error className={styles.error}>
    <div role="alert">
      <h1>{ar ? "المنيو غير متاحة الآن" : "The menu is unavailable right now"}</h1>
      <p>{ar ? "تعذّر تحميل القائمة. حاول مرة أخرى." : "We could not load the menu. Please try again."}</p>
    </div>
    <button className={styles.action} disabled={pending} type="button" onClick={() => startTransition(() => router.refresh())}>
      {pending ? (ar ? "جاري التحميل…" : "Loading…") : (ar ? "إعادة المحاولة" : "Retry")}
    </button>
  </main>;
}

export function CafeFooter() {
  const ar = useLocale() === "ar";
  const { restaurant, href } = useStorefront();
  return <footer className={styles.footer}>
    <div className={styles.footerInner}>
      <div className={styles.footerTop}>
        <Brand restaurant={restaurant} href={href("/")} />
        <nav aria-label={ar ? "روابط التذييل" : "Footer navigation"}>
          <Link href={href("/menu")}>{ar ? "المنيو" : "Menu"}</Link>
          <Link href={href("/about")}>{ar ? "عن المطعم" : "About"}</Link>
          <Link href={href("/#contact")}>{ar ? "تواصل معنا" : "Contact"}</Link>
        </nav>
      </div>
      <div className={styles.footerBottom}>
        <span>© {new Date().getFullYear()} <bdi>{restaurant.name}</bdi></span>
        {restaurant.address && <bdi>{restaurant.address}</bdi>}
      </div>
    </div>
  </footer>;
}

export function CafeFrame({ children, className, ...scope }: ThemeFrameProps) {
  return <div {...scope} className={(className ?? "") + " " + styles.root}>
    <CafeNavbar />{children}
  </div>;
}
