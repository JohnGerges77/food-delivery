"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ShoppingBag, X } from "lucide-react";
import { useLocale } from "next-intl";
import { publicMoney, safePublicImage } from "@/lib/public-menu-presentation";
import { useCartStore, type CartAddition } from "@/store/cart-store";
import { PublicProductImage } from "./PublicProductImage";
import { useStorefront } from "./StorefrontContext";
import { StorefrontLink } from "./StorefrontLink";
import styles from "./CartFeedback.module.css";

const noItems = [] as const;

export function CartFeedback({ page }: { page: string }) {
  const { orderingEnabled } = useStorefront();
  if (!orderingEnabled || !["home", "menu", "product", "about"].includes(page)) return null;
  return <><AddToCartToast /><MobileCartBar /></>;
}

function AddToCartToast() {
  const { restaurant, href } = useStorefront();
  const ar = useLocale() === "ar";
  const [notification, setNotification] = useState<{ item: CartAddition; revision: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const toast = useRef<HTMLDivElement>(null);
  const lifetime = useRef({ remaining: 5000 });
  const success = ar ? "تمت الإضافة إلى السلة" : "Added to your cart";
  const item = notification?.item;

  useEffect(() => useCartStore.subscribe((state, previous) => {
    if (state.addRevision === previous.addRevision || state.lastAddition?.slug !== restaurant.slug) return;
    lifetime.current = { remaining: 5000 };
    setNotification({ item: state.lastAddition, revision: state.addRevision });
    setOpen(true);
  }), [restaurant.slug]);

  useEffect(() => {
    if (!notification || !open || hovered || focused) return;
    const current = lifetime.current;
    const start = performance.now();
    const timeout = window.setTimeout(() => setOpen(false), current.remaining);
    return () => {
      window.clearTimeout(timeout);
      current.remaining = Math.max(0, current.remaining - (performance.now() - start));
    };
  }, [notification, open, hovered, focused]);

  useEffect(() => {
    const element = toast.current;
    const header = element?.closest("[data-storefront-theme]")?.querySelector("[data-storefront-header]");
    if (!element || !header) return;
    const align = () => element.style.setProperty("--cart-header-height", `${header.getBoundingClientRect().height}px`);
    align();
    const observer = new ResizeObserver(align);
    observer.observe(header);
    return () => observer.disconnect();
  }, []);

  return <>
    <div role="status" aria-atomic="true" className="sr-only">
      {open && item && <span key={notification.revision}>{success}. {item.name}{item.variantName ? `, ${item.variantName}` : ""}. {ar ? "الكمية" : "Quantity"} {item.quantity}.</span>}
    </div>
    <div ref={toast} data-cart-toast data-open={open} inert={!open} className={styles.toast}
      onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)} onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      {item && <>
        <div className={styles.toastContent}>
          {safePublicImage(item.image) && <span className={styles.thumbnail} aria-hidden="true">
            <PublicProductImage src={item.image} alt="" sizes="52px" variant="small" className="object-cover" />
          </span>}
          <div className={styles.detail}>
            <p className={styles.success}><Check size={15} aria-hidden="true" />{success}</p>
            <p className={styles.itemName}><bdi>{item.name}</bdi></p>
            <p className={styles.lineNote}><bdi>×{item.quantity}</bdi>{item.variantName && <> <bdi>{item.variantName}</bdi></>}</p>
          </div>
        </div>
        <button type="button" className={styles.dismiss} aria-label={ar ? "إغلاق الإشعار" : "Dismiss notification"}
          onClick={() => { setHovered(false); setFocused(false); setOpen(false); }}><X size={17} aria-hidden="true" /></button>
        <StorefrontLink className={styles.toastAction} href={href("/cart")}>{ar ? "عرض السلة" : "View Cart"}</StorefrontLink>
      </>}
    </div>
  </>;
}

function MobileCartBar() {
  const locale = useLocale();
  const ar = locale === "ar";
  const { restaurant, href } = useStorefront();
  const items = useCartStore(state => state.tenantSlug === restaurant.slug ? state.items : noItems);
  if (!items.length) return null;
  const quantity = items.reduce((total, item) => total + item.quantity, 0);
  const subtotal = items.reduce((total, item) => total + item.price * item.quantity, 0);
  return <div data-mobile-cart-bar className={styles.mobileBar}>
    <StorefrontLink className={styles.barLink} href={href("/cart")}>
      <span className={styles.barIcon}>
        <span className="sr-only">{ar ? "الكمية" : "Quantity"} </span>
        <ShoppingBag size={20} aria-hidden="true" /><bdi>{quantity}</bdi>
      </span>
      <span className={styles.barSubtotal}><span>{ar ? "المجموع الفرعي" : "Subtotal"}</span>
        <strong><bdi>{publicMoney(subtotal, restaurant.currency, locale)}</bdi></strong>
      </span>
      <span className={styles.barAction}>{ar ? "عرض السلة" : "View Cart"}</span>
    </StorefrontLink>
  </div>;
}
