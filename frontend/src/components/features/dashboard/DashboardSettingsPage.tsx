"use client";

import { ownerText } from "./owner-copy";

import { CheckCircle2, Clock3, Images, LoaderCircle, MessageCircle, Palette, Save, Store, Truck } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { ApiError } from "@/services/api-client";
import { listOwnerProducts, type OwnerProduct } from "@/services/owner-products-service";
import { allOwnerCategories } from "@/services/owner-categories-service";
import { safePublicImage } from "@/lib/public-menu-presentation";
import { normalizeStorefrontAccent, storefrontAccentStyle, themeDefaultAccent } from "@/lib/storefront-accent";
import { resolveStorefrontTheme } from "@/lib/storefront-theme";
import { OwnerImagePreview } from "./OwnerImagePreview";
import { getOwnerRestaurant, patchOwnerRestaurant, restaurantToForm, settingsPatch, validateSettingsForm,
  type OwnerRestaurant, type RestaurantSettingsForm } from "@/services/owner-restaurant-service";
import { useAuthStore } from "@/store/auth-store";
import { ActionButton, DashboardCard, SettingsSection, inputClass, textareaClass } from "./DashboardUI";
import { OwnerImageUpload } from "./OwnerImageUpload";
import { RestaurantPhoneInput } from "./RestaurantPhoneInput";

type Key = Exclude<keyof RestaurantSettingsForm, "deliveryAvailable" | "whatsappOrderingEnabled">;
type Errors = Partial<Record<keyof RestaurantSettingsForm, string>>;
const profile: [Key, string, string?][] = [
  ["name", "Restaurant Name"], ["phone", "Phone", "tel"], ["contactEmail", "Email", "email"],
  ["address", "Address"], ["description", "Description", "textarea"],
];
const social: [Key, string, string?][] = [["facebook", "Facebook", "url"], ["instagram", "Instagram", "url"]];

function message(error: unknown, action: "load" | "save") {
  if (error instanceof ApiError) {
    if (error.code === "WHATSAPP_DESTINATION_NOT_APPROVED")
      return "This WhatsApp number is not approved for ordering. Turn off WhatsApp ordering to save it.";
    if (error.status === 403) return "Request rejected. Check the trusted Origin and CSRF configuration, then retry.";
    if (error.status === 400) return "The server rejected these values. Review the fields and retry.";
    if (error.status === 404) return "Restaurant settings are unavailable for this owner.";
  }
  return action === "load" ? "Could not load restaurant settings. Check your connection and retry." :
    "Could not confirm the save. Retry or reload to check current settings.";
}

export function DashboardSettingsPage() {
  const ownerId = useAuthStore((state) => state.context?.restaurant.id);
  return <RestaurantSettingsEditor key={ownerId} ownerId={ownerId} />;
}

function RestaurantSettingsEditor({ ownerId }: { ownerId: string | undefined }) {
  const ar = useLocale() === "ar";
  const labels: Record<string, string> = { "Image URL": "رابط الصورة", "Restaurant Name": "اسم المطعم", Phone: "رقم الهاتف", Email: "البريد الإلكتروني", Address: "العنوان", "Logo URL": "رابط الشعار", Description: "الوصف", "WhatsApp phone or wa.me URL": "رقم واتساب أو رابط wa.me", "Opening Hours": "ساعات العمل", "Estimated Delivery Time": "وقت التوصيل المتوقع", "Brand Name": "اسم العلامة", "Primary Color (hex)": "اللون الأساسي (hex)" };
  const restore = useAuthStore((state) => state.restore);
  const syncRestaurant = useAuthStore((state) => state.updateRestaurantSummary);
  const [restaurant, setRestaurant] = useState<OwnerRestaurant | null>(null);
  const [form, setForm] = useState<RestaurantSettingsForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [reload, setReload] = useState(0);
  const [heroProducts, setHeroProducts] = useState<OwnerProduct[]>([]);
  const [heroPage, setHeroPage] = useState(1);
  const [heroHasNext, setHeroHasNext] = useState(false);
  const [heroError, setHeroError] = useState("");
  const [activeHeroCategories, setActiveHeroCategories] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!ownerId) return;
    let cancelled = false;
    void allOwnerCategories().then((categories) => {
      if (!cancelled) setActiveHeroCategories(new Set(categories.filter((item) => item.isActive).map((item) => item.id)));
    }).catch(() => { if (!cancelled) setHeroError("Could not load eligible categories. Retry to choose a Hero product."); });
    return () => { cancelled = true; };
  }, [ownerId, reload]);

  useEffect(() => {
    if (!ownerId) return;
    let cancelled = false;
    void listOwnerProducts({ page: heroPage, limit: 100, isAvailable: true, sort: "name" }).then((result) => {
      if (cancelled) return;
      setHeroProducts((current) => heroPage === 1 ? result.products : [...current, ...result.products]);
      setHeroHasNext(result.pagination.hasNext);
      setHeroError("");
    }).catch(() => { if (!cancelled) setHeroError("Could not load products. Retry to choose a Hero product."); });
    return () => { cancelled = true; };
  }, [ownerId, heroPage, reload]);

  useEffect(() => {
    let cancelled = false;
    if (!ownerId) return;
    void getOwnerRestaurant().then((result) => {
      if (cancelled) return;
      if (result.id !== ownerId) throw new ApiError(null, "Restaurant identity mismatch");
      setRestaurant(result);
      setForm(restaurantToForm(result));
      setLoading(false);
    }).catch((cause: unknown) => {
      if (cancelled) return;
      if (cause instanceof ApiError && cause.status === 401) { void restore(); return; }
      setError(message(cause, "load"));
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [ownerId, reload, restore]);

  let dirty = false;
  const eligibleHeroProducts = heroProducts.filter((item) => activeHeroCategories.has(item.categoryId));
  if (restaurant && form) {
    try { dirty = Object.keys(settingsPatch(form, restaurant)).length > 0; }
    catch { dirty = true; }
  }
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function change<K extends keyof RestaurantSettingsForm>(key: K, value: RestaurantSettingsForm[K]) {
    setForm((current) => current ? { ...current, [key]: value } : current);
    setErrors((current) => ({ ...current, [key]: undefined }));
    setSaved(false);
    setError("");
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !restaurant || saving) return;
    const validation = validateSettingsForm(form, restaurant);
    setErrors(validation);
    if (Object.keys(validation).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("#owner-settings-form [aria-invalid=true]")?.focus());
      return;
    }
    const patch = settingsPatch(form, restaurant);
    if (!Object.keys(patch).length) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const result = await patchOwnerRestaurant(patch);
      if (result.id !== ownerId || result.id !== restaurant.id) throw new ApiError(null, "Restaurant identity mismatch");
      setRestaurant(result);
      setForm(restaurantToForm(result));
      syncRestaurant({ id: result.id, name: result.name, slug: result.slug, currency: result.currency });
      setSaved(true);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) void restore();
      else setError(message(cause, "save"));
    } finally { setSaving(false); }
  }

  function field(key: Key, label: string, type = "text") {
    if (!form) return null;
    const id = `settings-${key}`;
    if (key === "phone" || key === "whatsapp") {
      const countryKey = key === "phone" ? "phoneCountry" : "whatsappCountry";
      return <RestaurantPhoneInput key={key} id={id} label={ar ? labels[label] ?? label : label}
        locale={ar ? "ar" : "en"} value={form[key]} country={form[countryKey]} disabled={saving}
        error={errors[key] ? ownerText(ar ? "ar" : "en", errors[key]) : undefined}
        onChange={(value, country) => { change(key, value); change(countryKey, country); }} />;
    }
    const props = { id, value: form[key], disabled: saving, "aria-invalid": Boolean(errors[key]),
      "aria-describedby": errors[key] ? `error-${key}` : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => change(key, event.target.value) };
    return <div key={key} className={key === "description" || key === "logoUrl" ? "sm:col-span-2" : ""}>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{ar ? labels[label] ?? label : label}</label>
      {type === "textarea" ? <textarea {...props} className={textareaClass} /> : <input {...props} className={inputClass} type={type} dir={key === "primaryColor" || type === "url" ? "ltr" : undefined} inputMode={key === "deliveryFee" || key === "minimumOrder" ? "decimal" : undefined} />}
      {errors[key] ? <p id={`error-${key}`} className="mt-2 text-sm text-red-300">{ownerText(ar ? "ar" : "en", errors[key]!)}</p> : null}
    </div>;
  }

  const theme = resolveStorefrontTheme({ storefrontTheme: restaurant?.storefrontTheme });
  const previewAccent = storefrontAccentStyle(theme, form?.primaryColor);
  return <section>
    {loading ? <div role="status" aria-label={ownerText((ar ? "ar" : "en"), "Loading restaurant settings")} className="grid motion-safe:animate-pulse gap-3 xl:grid-cols-[1fr_0.85fr]">
      {[8, 4].map((count) => <DashboardCard className="p-6" key={count}><div className="h-7 w-48 rounded bg-white/10" /><div className="mt-6 grid gap-4 sm:grid-cols-2">{Array.from({ length: count }, (_, index) => <div className="h-16 rounded-xl bg-white/[0.06]" key={index} />)}</div></DashboardCard>)}
    </div> : !form || !restaurant ? <DashboardCard className="p-6"><p role="alert" className="text-red-200">{ownerText(ar ? "ar" : "en", error)}</p><ActionButton className="mt-5" onClick={() => { setLoading(true); setError(""); setReload((value) => value + 1); }}>{ownerText((ar ? "ar" : "en"), "Retry")}</ActionButton></DashboardCard> :
    <form id="owner-settings-form" noValidate onSubmit={(event) => void save(event)} className="grid max-w-5xl gap-3">
      <SettingsSection icon={Store} title={ar ? "بيانات المطعم" : "Restaurant profile"} expanded invalid={profile.some(([key]) => Boolean(errors[key]))}>
        <div className="grid gap-3 sm:grid-cols-2">{profile.map(([key, label, type]) => field(key, label, type))}</div>
        <p className="mt-3 text-sm text-[color:var(--text-muted)]">{ar ? "رابط المطعم" : "Storefront slug"} <bdi className="font-semibold">{restaurant.slug}</bdi></p>
      </SettingsSection>
      <SettingsSection icon={Clock3} title={ar ? "ساعات العمل" : "Opening hours"} invalid={Boolean(errors.openingHours)}>
        {field("openingHours", ar ? "النص المعروض في المنيو" : "Hours shown on the storefront")}
      </SettingsSection>
      <SettingsSection icon={MessageCircle} title={ar ? "روابط التواصل وواتساب" : "Social links and WhatsApp"} invalid={social.some(([key]) => Boolean(errors[key])) || Boolean(errors.whatsapp)}>
        <div className="grid gap-3 sm:grid-cols-2">{social.map(([key, label, type]) => field(key, label, type))}
          {restaurant.onlineOrderingEnabled !== false && field("whatsapp", ar ? "رقم واتساب" : "WhatsApp number", "tel")}
        </div>
        {restaurant.onlineOrderingEnabled !== false && <label className="mt-3 flex min-h-11 items-center justify-between gap-3 rounded-lg bg-[color:var(--card-muted)] p-3">
          <span><span className="block font-semibold">{ar ? "تفعيل الطلب عبر واتساب" : "Enable WhatsApp ordering"}</span>
            <span className="text-sm text-[color:var(--text-muted)]">{ar ? "اختر الدولة واكتب الرقم المحلي، أو الصق رقمًا دوليًا أو رابط wa.me." : "Enter a local number with its country code, an international number, or a wa.me link."}</span>
          </span><input type="checkbox" checked={form.whatsappOrderingEnabled} disabled={saving}
            onChange={(event) => change("whatsappOrderingEnabled", event.target.checked)} className="size-5 shrink-0 accent-[color:var(--primary)]" />
        </label>}
      </SettingsSection>
      <SettingsSection icon={Truck} title={restaurant.onlineOrderingEnabled === false ? (ar ? "منيو رقمية فقط" : "Digital Menu Only") : (ar ? "الطلبات والتوصيل" : "Ordering and delivery")}
        expanded invalid={Boolean(errors.deliveryFee || errors.minimumOrder || errors.estimatedDeliveryTime)}>
        {restaurant.onlineOrderingEnabled === false ?
          <p className="text-sm text-[color:var(--text-muted)]">{ar ? "يتحكم مدير المنصة في إتاحة الطلبات. يمكنك إدارة المنيو ومراجعة الطلبات السابقة." : "Platform Admin controls online ordering. You can manage the menu and review past orders."}</p> :
          <div className="grid gap-3 sm:grid-cols-2">
            {field("deliveryFee", (ar ? "رسوم التوصيل" : "Delivery Fee") + " (" + restaurant.currency + ")")}
            {field("minimumOrder", (ar ? "الحد الأدنى للطلب" : "Minimum Order") + " (" + restaurant.currency + ")")}
            {field("estimatedDeliveryTime", ar ? "وقت التوصيل المتوقع" : "Estimated Delivery Time")}
            <label className="flex min-h-11 items-center justify-between gap-3 self-end rounded-lg bg-[color:var(--card-muted)] p-3">
              <span className="font-semibold">{ownerText(ar ? "ar" : "en", "Delivery Available")}</span><input type="checkbox" checked={form.deliveryAvailable} disabled={saving}
                onChange={(event) => change("deliveryAvailable", event.target.checked)} className="size-5 shrink-0 accent-[color:var(--primary)]" />
            </label>
          </div>}
      </SettingsSection>
      <SettingsSection icon={Images} title={ar ? "صور واجهة المطعم والمنيو" : "Storefront and menu images"}
        invalid={Boolean(errors.logoUrl || errors.aboutImageUrl || errors.heroImageUrl || errors.menuHeroImageUrl || errors.heroProductId)}>
        <div className="grid gap-3">
          {field("logoUrl", "Logo URL", "url")}
        <div className="mt-3"><OwnerImageUpload target={{ kind: "logo" }} currentUrl={restaurant.logoUrl} onChanged={(url) => {
          setRestaurant({ ...restaurant, logoUrl: url }); setForm({ ...form, logoUrl: url ?? "" }); setSaved(false);
        }} /></div>
          {([
            ["heroImageUrl", ar ? "رابط صورة واجهة المطعم" : "Storefront hero image URL", ar ? "عند تركه فارغًا تُستخدم صورة القالب الافتراضية." : "Leave blank to use the theme fallback."],
            ["menuHeroImageUrl", ar ? "رابط صورة واجهة المنيو" : "Menu hero image URL", ar ? "عند تركه فارغًا تُستخدم صورة الواجهة أو صورة منتج مميز." : "Leave blank to use the storefront or a featured product image."],
            ["aboutImageUrl", ar ? "رابط صورة عن المطعم" : "About restaurant image URL", ""],
          ] as const).map(([key, title, hint]) => <div className="grid gap-2" key={key}>
            {field(key, title, "url")}{hint && <p className="text-xs text-[color:var(--text-muted)]">{hint}</p>}
            {safePublicImage(form[key]) && <div className="flex items-center gap-2">
              <OwnerImagePreview src={form[key].trim()} label={title} />
              <ActionButton variant="ghost" disabled={saving} onClick={() => change(key, "")}>{ar ? "إزالة الصورة" : "Remove image"}</ActionButton>
            </div>}
          </div>)}
        </div>
        <div className="mt-3 border-t border-[color:var(--border)] pt-1">
          <label htmlFor="settings-hero-product" className="mt-2 block text-sm font-semibold">{ownerText((ar ? "ar" : "en"), "Featured Hero product")}</label>
          <select id="settings-hero-product" className={inputClass + " mt-1"} aria-invalid={Boolean(errors.heroProductId)} aria-describedby={errors.heroProductId ? "error-heroProductId" : undefined} value={form.heroProductId} disabled={saving} onChange={(event) => change("heroProductId", event.target.value)}>
            <option value="">{ownerText((ar ? "ar" : "en"), "Automatic selection / graphic fallback")}</option>
            {form.heroProductId && !eligibleHeroProducts.some((item) => item.id === form.heroProductId) && <option value={form.heroProductId}>{ownerText((ar ? "ar" : "en"), "Previously selected product (unavailable or not loaded)")}</option>}
            {eligibleHeroProducts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
          {errors.heroProductId && <p id="error-heroProductId" role="alert" className="mt-2 text-sm text-red-300">{ownerText(ar ? "ar" : "en", errors.heroProductId)}</p>}
          {heroError && <p role="alert" className="mt-3 text-sm text-red-300">{ownerText(ar ? "ar" : "en", heroError)} <button type="button" className="underline" onClick={() => setReload((value) => value + 1)}>{ownerText((ar ? "ar" : "en"), "Retry")}</button></p>}
          {heroHasNext && <button type="button" className="mt-3 min-h-11 text-sm font-semibold text-[color:var(--primary-light)] underline" onClick={() => setHeroPage((page) => page + 1)}>{ownerText((ar ? "ar" : "en"), "Load more products")}</button>}
          {(() => {
            const product = eligibleHeroProducts.find((item) => item.id === form.heroProductId);
            const image = product && safePublicImage(product.imageUrl || product.images[0]);
            return image && product ? <div className="mt-2"><OwnerImagePreview src={image} label={product.name} /></div> : null;
          })()}
        </div>
      </SettingsSection>
      <SettingsSection icon={Palette} title={ar ? "المظهر" : "Appearance"} invalid={Boolean(errors.brandName || errors.primaryColor)}>
        <div className="grid gap-3">
            {field("brandName", "Brand Name")}
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
              {field("primaryColor", "Primary Color (hex)")}
              <input data-primary-picker type="color" disabled={saving}
                aria-label={ar ? "اختيار اللون الأساسي" : "Pick primary color"}
                className="h-12 w-14 cursor-pointer rounded-md border border-white/20 bg-transparent p-1 focus-visible:outline-2"
                value={normalizeStorefrontAccent(form.primaryColor) ?? themeDefaultAccent[theme]}
                onChange={(event) => change("primaryColor", event.target.value)} />
            </div>
            <button type="button" disabled={saving || !form.primaryColor} onClick={() => change("primaryColor", "")}
              className="min-h-11 w-fit text-sm font-semibold underline disabled:opacity-50">
              {ar ? "استعادة لون القالب الافتراضي" : "Reset to Theme Default"}
            </button>
            <div data-storefront-theme={theme} data-custom-accent={previewAccent ? "" : undefined} style={previewAccent}
              className="rounded-xl border border-[color:var(--sf-border)] bg-[color:var(--sf-surface)] p-4 text-[color:var(--sf-text)]">
              <p className="text-xs text-[color:var(--sf-text-muted)]">{ar ? "معاينة واجهة المطعم" : "Storefront preview"}</p>
              <p className="mt-1 break-words text-lg font-semibold">{form.brandName || restaurant.name}</p>
              <span className="mt-3 inline-flex rounded-full bg-[color:var(--sf-primary)] px-4 py-2 text-sm font-bold text-[color:var(--sf-on-primary)]">
                {ar ? "استعرض المنيو" : "Explore Menu"}
              </span>
            </div>
          </div>
      </SettingsSection>
        {error ? <p role="alert" className="rounded-xl border border-red-400/25 bg-red-500/10 p-4 text-sm text-red-200">{ownerText(ar ? "ar" : "en", error)}</p> : null}
        <div className="owner-card owner-settings-actions owner-form-actions">
        {saved && <p role="status" className="flex items-center gap-2 text-sm font-semibold text-[color:var(--owner-positive)]"><CheckCircle2 size={16} aria-hidden="true" />{ar ? "تم حفظ الإعدادات" : "Settings saved"}</p>}
        {dirty && <p className="me-auto text-sm text-[color:var(--owner-pending)]">{ar ? "تغييرات غير محفوظة" : "Unsaved changes"}</p>}
        <ActionButton disabled={!dirty || saving} type="submit">{saving ? <LoaderCircle aria-hidden="true" className="animate-spin" size={17} /> : <Save aria-hidden="true" size={17} />}{saving ? (ar ? "جارٍ الحفظ…" : ownerText((ar ? "ar" : "en"), "Saving…")) : (ar ? "حفظ الإعدادات" : "Save Settings")}</ActionButton>
        </div>
    </form>}
  </section>;
}
