"use client";
import { productDisplayPrice } from "@/lib/public-menu-presentation";
import { VariantEditor } from "./VariantEditor";

import { ownerText, productFeedback, productImageLabel, productImagesTitle } from "./owner-copy";

import { ImageIcon, Package, Plus, Star, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { ApiError } from "@/services/api-client";
import { deleteOwnerGalleryImage, isManagedImage } from "@/services/owner-media-service";
import { ownerCatalogError, type OwnerPagination } from "@/services/owner-catalog-common";
import { allOwnerCategories, type OwnerCategory } from "@/services/owner-categories-service";
import { createOwnerProduct, currencyDigits, deleteOwnerProduct, formatOwnerPrice, getOwnerProduct,
  listOwnerProducts, patchOwnerProduct, productPatch, productToForm, productWrite, validateProductForm,
  type OwnerProduct, type ProductFormValues, type ProductSort } from "@/services/owner-products-service";
import { useAuthStore } from "@/store/auth-store";
import { CatalogActions, CatalogActionSheet, CatalogFilterBar, CatalogPagination } from "./CatalogManagement";
import { CatalogImage } from "./CatalogImage";
import { CatalogToast } from "./CatalogToast";
import { ActionButton, DashboardCard, DashboardModal, SearchInput, StatusBadge, inputClass, textareaClass } from "./DashboardUI";
import { OwnerImagePreview } from "./OwnerImagePreview";
import { OwnerImageUpload } from "./OwnerImageUpload";
import { useOwnerMediaAvailability } from "./useOwnerMediaAvailability";

const limit = 12;
type Errors = Partial<Record<keyof ProductFormValues, string>>;
type TextKey = Exclude<keyof ProductFormValues, "isAvailable" | "isFeatured" | "variants">;

export function DashboardProductsPage() {
  const context = useAuthStore((state) => state.context);
  if (!context) return null;
  return <ProductEditor key={`${context.restaurant.id}:${context.restaurant.currency}`} currency={context.restaurant.currency} />;
}

function ProductEditor({ currency }: { currency: string }) {
  const { available: mediaAvailable } = useOwnerMediaAvailability();
  const locale = useLocale();
  const ar = locale === "ar";
  const restore = useAuthStore((state) => state.restore);
  const [products, setProducts] = useState<OwnerProduct[]>([]);
  const [actionsTarget, setActionsTarget] = useState<OwnerProduct | null>(null);
  const [imageTarget, setImageTarget] = useState<OwnerProduct | null>(null);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [galleryError, setGalleryError] = useState("");
  const [categories, setCategories] = useState<OwnerCategory[]>([]);
  const [pagination, setPagination] = useState<OwnerPagination | null>(null);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<ProductSort>("-createdAt");
  const [categoryId, setCategoryId] = useState("");
  const [available, setAvailable] = useState("all");
  const [featured, setFeatured] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [categoryLoading, setCategoryLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [actionError, setActionError] = useState("");
  const [revision, setRevision] = useState(0);
  const [categoryRevision, setCategoryRevision] = useState(0);
  const [mode, setMode] = useState<"create" | "edit" | null>(null);
  const [editImage, setEditImage] = useState(false);
  const [editing, setEditing] = useState<OwnerProduct | null>(null);
  const [form, setForm] = useState<ProductFormValues>(productToForm());
  const [errors, setErrors] = useState<Errors>({});
  const [modalError, setModalError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<OwnerProduct | null>(null);
  const [deleteConflict, setDeleteConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void allOwnerCategories().then((result) => {
      if (cancelled) return;
      setCategories(result); setCategoryLoading(false);
    }).catch((error: unknown) => {
      if (cancelled) return;
      if (error instanceof ApiError && error.status === 401) { void restore(); return; }
      setCategoryError(ownerText(locale, ownerCatalogError(error, "Could not load categories. Retry to select a real category.")));
      setCategoryLoading(false);
    });
    return () => { cancelled = true; };
  }, [categoryRevision, restore, locale]);

  useEffect(() => {
    let cancelled = false;
    void listOwnerProducts({ page, limit, sort, categoryId: categoryId || undefined,
      isAvailable: available === "all" ? undefined : available === "true",
      isFeatured: featured === "all" ? undefined : featured === "true" }).then((result) => {
      if (cancelled) return;
      if (page > 1 && result.products.length === 0) { setPage(page - 1); return; }
      setProducts(result.products); setPagination(result.pagination); setLoading(false);
    }).catch((error: unknown) => {
      if (cancelled) return;
      if (error instanceof ApiError && error.status === 401) { void restore(); return; }
      setLoadError(ownerText(locale, ownerCatalogError(error, "Could not load products. Retry when the connection is available.")));
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [page, sort, categoryId, available, featured, revision, restore, locale]);

  function refreshProducts() { setLoading(true); setLoadError(""); setRevision((value) => value + 1); }
  function refreshCategories() { setCategoryLoading(true); setCategoryError(""); setCategoryRevision((value) => value + 1); }
  function changeFilter(change: () => void) { setLoading(true); setLoadError(""); setPage(1); change(); }
  function failure(error: unknown, fallback: string) {
    if (error instanceof ApiError && error.status === 401) { void restore(); return ""; }
    if (error instanceof ApiError && error.status === 404) { refreshCategories(); refreshProducts(); }
    return ownerText(locale, ownerCatalogError(error, fallback));
  }

  function openCreate() {
    if (!categories.length) return;
    setEditImage(false);
    setForm({ ...productToForm(), categoryId: categories[0].id });
    setEditing(null); setErrors({}); setModalError(""); setMode("create");
  }
  async function openEdit(product: OwnerProduct, focusImage = false) {
    if (openingId) return;
    setOpeningId(product.id);
    try {
      const detail = await getOwnerProduct(product.id);
      setEditImage(focusImage); setEditing(detail); setForm(productToForm(detail)); setErrors({}); setModalError(""); setMode("edit");
    } catch (error) { setActionError(failure(error, ownerText(locale, "Could not open this product. Retry."))); }
    finally { setOpeningId(null); }
  }
  function closeModal() { if (!busy) { setMode(null); setEditing(null); setDeleteTarget(null); setDeleteConflict(false); setModalError(""); } }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const validation = validateProductForm(form, categories, currency);
    setErrors(validation);
    if (Object.keys(validation).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>("dialog[open] [aria-invalid=true]")?.focus());
      return;
    }
    const patch = editing ? productPatch(form, editing, categories, currency) : null;
    if (patch && !Object.keys(patch).length) { closeModal(); return; }
    setBusy(true); setModalError("");
    try {
      const result = editing ? await patchOwnerProduct(editing.id, patch!) :
        await createOwnerProduct(productWrite(form, categories, currency));
      setFeedback(productFeedback(locale, result.name, editing ? "updated" : "created")); setActionError("");
      setMode(null); setEditing(null);
      if (!editing) setPage(1);
      refreshProducts();
    } catch (error) { setModalError(failure(error, ownerText(locale, "Could not confirm the save. Retry or refresh to check current data."))); }
    finally { setBusy(false); }
  }

  async function toggle(product: OwnerProduct, field: "isAvailable" | "isFeatured") {
    if (busy) return;
    setBusy(true); setActionError("");
    try {
      const result = await patchOwnerProduct(product.id, { [field]: !product[field] });
      setFeedback(productFeedback(locale, result.name, "updated")); refreshProducts();
    } catch (error) { setActionError(failure(error, ownerText(locale, "Could not update this product."))); }
    finally { setBusy(false); }
  }

  async function remove() {
    if (!deleteTarget || busy) return;
    setBusy(true); setModalError(""); setDeleteConflict(false);
    try {
      await deleteOwnerProduct(deleteTarget.id);
      setFeedback(productFeedback(locale, deleteTarget.name, "deleted")); setActionError(""); setDeleteTarget(null); refreshProducts();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setDeleteConflict(true);
        setModalError(ownerText(locale, "This Product appears in a historical Order and cannot be deleted. Mark it unavailable instead."));
      } else setModalError(failure(error, ownerText(locale, "Could not confirm deletion. Refresh to check current data.")));
    } finally { setBusy(false); }
  }

  async function makeUnavailable() {
    if (!deleteTarget || busy) return;
    setBusy(true); setModalError("");
    try {
      const result = await patchOwnerProduct(deleteTarget.id, { isAvailable: false });
      setFeedback(productFeedback(locale, result.name, "unavailable")); setActionError(""); setDeleteTarget(null); setDeleteConflict(false); refreshProducts();
    } catch (error) { setModalError(failure(error, ownerText(locale, "Could not make this product unavailable."))); }
    finally { setBusy(false); }
  }

  const categoryMap = useMemo(() => new Map(categories.map((item) => [item.id, item])), [categories]);
  const visible = products.filter((product) => !query.trim() ||
    [product.name, product.slug, product.description ?? "", categoryMap.get(product.categoryId)?.name ?? ""].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const price = (value: number) => formatOwnerPrice(value, currency, locale);
  const image = (product: OwnerProduct) => product.imageUrl || product.images[0] || null;

  function field(key: TextKey, label: string, textarea = false) {
    const id = `product-${key}`;
    const props = { id, value: form[key], disabled: busy, "aria-invalid": Boolean(errors[key]),
      "aria-describedby": errors[key] ? `product-error-${key}` : undefined,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setForm({ ...form, [key]: event.target.value }); setErrors({ ...errors, [key]: undefined }); } };
    return <div key={key}><label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      {textarea ? <textarea {...props} className={textareaClass} /> : <input {...props} className={inputClass} inputMode={key === "imageUrl" ? "url" : key === "preparationTime" ? "numeric" : key === "price" || key === "oldPrice" || key === "calories" ? "decimal" : undefined} dir={key === "imageUrl" ? "ltr" : undefined} />}
      {errors[key] ? <p className="mt-1 text-sm text-red-300" id={`product-error-${key}`}>{ownerText(locale, errors[key]!)}</p> : null}</div>;
  }

  const copy = (value: string) => ownerText(locale, value);
  const categoryName = (product: OwnerProduct) => categoryMap.get(product.categoryId)?.name ?? copy("Category unavailable");
  const categoryHidden = (product: OwnerProduct) => categoryMap.get(product.categoryId)?.isActive === false;
  const sortOptions: Record<ProductSort, string> = {
    "-createdAt": "Newest", createdAt: "Oldest", name: "Name A–Z", "-name": "Name Z–A", price: "Price low–high", "-price": "Price high–low",
  };
  const activeFilters = [
    categoryId && categoryMap.get(categoryId)?.name,
    available !== "all" && copy(available === "true" ? "Available" : "Unavailable"),
    featured !== "all" && copy(featured === "true" ? "Featured" : "Not featured"),
    sort !== "-createdAt" && copy(sortOptions[sort]),
  ].filter((item): item is string => Boolean(item));

  const actions = (product: OwnerProduct) => <CatalogActions name={product.name} busy={busy}
    opening={openingId !== null} onEdit={() => void openEdit(product)} onMore={() => setActionsTarget(product)} />;

  async function removeGalleryImage(url: string) {
    if (!imageTarget || galleryBusy || !mediaAvailable) return;
    const assetId = /\/media\/([0-9a-f]{24})\/large$/.exec(url)?.[1];
    if (!assetId) return;
    setGalleryBusy(true); setGalleryError("");
    try {
      await deleteOwnerGalleryImage(imageTarget.id, assetId);
      const images = imageTarget.images.filter((item) => item !== url);
      setImageTarget({ ...imageTarget, images });
      setProducts((items) => items.map((item) => item.id === imageTarget.id ? { ...item, images } : item));
      refreshProducts();
    } catch (error) {
      setGalleryError(ar ? ownerText("ar", "Could not remove image.") : error instanceof Error ? error.message : "Could not remove image.");
    } finally { setGalleryBusy(false); }
  }

  return <section>
    <div className="mb-2 flex min-h-11 items-center justify-between gap-2">
      {pagination && !loadError ? <p className="text-sm text-[color:var(--text-muted)]">{pagination.total} {ar ? "منتج" : pagination.total === 1 ? "product" : "products"}</p> : <span />}
      <ActionButton disabled={!categories.length || categoryLoading || Boolean(categoryError)} onClick={openCreate}><Plus aria-hidden="true" size={17} />{ar ? "إضافة منتج" : "Add Product"}</ActionButton>
    </div>
    {openingId && <span className="sr-only" role="status">{copy("Opening…")}</span>}
    <CatalogToast message={actionError || feedback} error={Boolean(actionError)} onClose={() => { setActionError(""); setFeedback(""); }} />
    {categoryError ? <DashboardCard className="mb-5 p-5"><p role="alert" className="text-red-200">{categoryError}</p><ActionButton className="mt-4" onClick={refreshCategories}>{ownerText((ar ? "ar" : "en"), "Retry Categories")}</ActionButton></DashboardCard> : null}
    {!categoryLoading && !categoryError && categories.length === 0 ? <DashboardCard className="mb-5 p-5"><p>{ownerText((ar ? "ar" : "en"), "Create a Category before adding Products.")}</p><Link className="mt-3 inline-block text-[color:var(--primary-light)] underline" href={routes.categories}>{ownerText((ar ? "ar" : "en"), "Go to Categories")}</Link></DashboardCard> : null}
    <CatalogFilterBar active={activeFilters} search={<SearchInput value={query} onChange={setQuery}
      placeholder={ar ? "ابحث في هذه الصفحة" : "Search this page"} />}>
      <select aria-label={copy("Filter by category")} className={inputClass} value={categoryId} onChange={(event) => changeFilter(() => setCategoryId(event.target.value))}>
        <option value="">{copy("All categories")}</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}{item.isActive ? "" : copy(" (inactive)")}</option>)}
      </select>
      <select aria-label={copy("Filter by availability")} className={inputClass} value={available} onChange={(event) => changeFilter(() => setAvailable(event.target.value))}>
        <option value="all">{copy("Any availability")}</option><option value="true">{copy("Available")}</option><option value="false">{copy("Unavailable")}</option>
      </select>
      <select aria-label={copy("Filter by featured")} className={inputClass} value={featured} onChange={(event) => changeFilter(() => setFeatured(event.target.value))}>
        <option value="all">{copy("Any featured")}</option><option value="true">{copy("Featured")}</option><option value="false">{copy("Not featured")}</option>
      </select>
      <select aria-label={copy("Product sort")} className={inputClass} value={sort} onChange={(event) => changeFilter(() => setSort(event.target.value as ProductSort))}>
        {Object.entries(sortOptions).map(([value, label]) => <option key={value} value={value}>{copy(label)}</option>)}
      </select>
    </CatalogFilterBar>
    {loading || categoryLoading ? <div role="status" aria-label={ownerText((ar ? "ar" : "en"), "Loading products")} className="owner-list mt-3 motion-safe:animate-pulse">{Array.from({ length: 5 }, (_, index) => <div className="h-[108px]" key={index} />)}</div> :
      loadError ? <DashboardCard className="mt-6 p-6"><p role="alert" className="text-red-200">{loadError}</p><ActionButton className="mt-4" onClick={refreshProducts}>{ownerText((ar ? "ar" : "en"), "Retry")}</ActionButton></DashboardCard> :
      pagination?.total === 0 ? <DashboardCard className="mt-6 p-8 text-center"><Package className="mx-auto text-[color:var(--primary-light)]" size={30} /><h3 className="mt-4 text-xl font-semibold">{ownerText((ar ? "ar" : "en"), "No products found")}</h3><p className="mt-2 text-sm text-[color:var(--text-muted)]">{ownerText((ar ? "ar" : "en"), "Try another filter or add a Product to a Category.")}</p></DashboardCard> :
      visible.length === 0 ? <DashboardCard className="mt-6 p-6 text-center">{ownerText((ar ? "ar" : "en"), "No products match on this page.")}</DashboardCard> :
      <div className="mt-3" aria-busy={openingId !== null}>
        <div className="owner-list hidden xl:block">
          <table className="owner-catalog-table">
            <colgroup><col className="w-[35%]" /><col className="w-[20%]" /><col className="w-[15%]" /><col className="w-[15%]" /><col className="w-[15%]" /></colgroup>
            <thead><tr>{["Product", "Category", "Price", "Status", "Actions"].map((label) => <th key={label} scope="col">{copy(label)}</th>)}</tr></thead>
            <tbody>{visible.map((product) => <tr key={product.id}>
              <td><div className="flex items-center gap-3">
                <div className="owner-thumbnail size-14"><CatalogImage alt="" src={image(product)} sizes="56px" thumbnail /></div>
                <div className="min-w-0"><p className="font-bold">{product.name}</p><p className="line-clamp-1 text-xs text-[color:var(--text-muted)]">{product.description}</p></div>
              </div></td>
              <td>{categoryName(product)}{categoryHidden(product) && <span className="block text-xs text-[color:var(--owner-pending)]">{ar ? "مخفي من المنيو" : "Hidden from menu"}</span>}</td>
              <td className="owner-price tabular-nums">{productDisplayPrice(product, currency, locale)}
                {!product.variants?.length && product.oldPrice !== null ? <span className="block text-xs text-[color:var(--text-muted)] line-through">{price(product.oldPrice)}</span> : null}
              </td>
              <td><StatusBadge status={product.isAvailable ? "Available" : "Unavailable"} />
                {product.isFeatured && <span className="owner-featured mt-1"><Star size={12} aria-hidden="true" />{copy("Featured")}</span>}
              </td>
              <td>{actions(product)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="owner-list xl:hidden">{visible.map((product) => <article key={product.id} className="owner-product-row">
          <div className="owner-thumbnail size-16 sm:size-[72px]"><CatalogImage alt="" src={image(product)} sizes="(min-width: 640px) 72px, 64px" thumbnail /></div>
          <div className="min-w-0">
            <h2><bdi>{product.name}</bdi></h2>
            <p className="mt-0.5 [overflow-wrap:anywhere] text-xs text-[color:var(--text-muted)]"><bdi>{categoryName(product)}</bdi>
              {categoryHidden(product) && <span className="text-[color:var(--owner-pending)]">{ar ? " (مخفي من المنيو)" : " (hidden from menu)"}</span>}
            </p>
            <p className="owner-price mt-1 text-sm font-bold tabular-nums"><bdi>{productDisplayPrice(product, currency, locale)}</bdi></p>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1"><StatusBadge status={product.isAvailable ? "Available" : "Unavailable"} />
              {product.isFeatured && <span className="owner-featured"><Star size={12} aria-hidden="true" />{copy("Featured")}</span>}
            </div>
          </div>
          {actions(product)}
        </article>)}</div>
      </div>}
    {!loading && !loadError && pagination && pagination.total > limit ? <CatalogPagination page={page} pageCount={Math.ceil(pagination.total / limit)} hasNext={pagination.hasNext}
      onPage={(next) => { setLoading(true); setPage(next); }} /> : null}
    <CatalogActionSheet name={actionsTarget?.name} onClose={() => setActionsTarget(null)}>
      {actionsTarget && <>
        <button type="button" className="owner-sheet-action" onClick={() => { setActionsTarget(null); setImageTarget(actionsTarget); }}>
          <ImageIcon size={17} aria-hidden="true" />{ar ? "إدارة الصور" : "Manage images"}
        </button>
        <button type="button" className="owner-sheet-action" onClick={() => { setActionsTarget(null); void toggle(actionsTarget, "isFeatured"); }}>
          <Star size={17} aria-hidden="true" />{copy(actionsTarget.isFeatured ? "Unfeature" : "Feature")}
        </button>
        <button type="button" className="owner-sheet-action" onClick={() => { setActionsTarget(null); void toggle(actionsTarget, "isAvailable"); }}>
          {copy(actionsTarget.isAvailable ? "Make unavailable" : "Make available")}
        </button>
        <button type="button" className="owner-sheet-action owner-sheet-action--danger" onClick={() => { setActionsTarget(null); setDeleteTarget(actionsTarget); setDeleteConflict(false); setModalError(""); }}>
          <Trash2 size={17} aria-hidden="true" />{copy("Delete")}
        </button>
      </>}
    </CatalogActionSheet>
    <DashboardModal open={mode !== null} title={mode === "edit" ? ownerText((ar ? "ar" : "en"), "Edit Product") : ownerText((ar ? "ar" : "en"), "Add Product")} onClose={closeModal} initialFocus={editImage ? "#product-imageUrl" : undefined}><form noValidate className="grid gap-3" onSubmit={(event) => void save(event)}>
      {field("name", ar ? "اسم المنتج" : "Product Name")}
      <div><label htmlFor="product-category" className="mb-1 block text-sm font-semibold">{ownerText((ar ? "ar" : "en"), "Category")}</label><select id="product-category" className={`${inputClass} appearance-none`} disabled={busy} value={form.categoryId} aria-invalid={Boolean(errors.categoryId)} aria-describedby={errors.categoryId ? "product-category-error" : undefined} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}{item.isActive ? "" : ownerText((ar ? "ar" : "en"), " (inactive — hidden publicly)")}</option>)}</select>{errors.categoryId ? <p id="product-category-error" className="mt-1 text-sm text-red-300">{ownerText(locale, errors.categoryId)}</p> : null}</div>
      <VariantEditor form={form} change={setForm} ar={ar} disabled={busy} invalid={Boolean(errors.variants)} />
      {errors.variants && <p id="product-variants-error" role="alert" className="text-sm text-[color:var(--owner-negative)]">{ar ? "راجع أسماء الأنواع وأسعارها." : "Review variant names and prices."}</p>}
      {!form.variants.length && <div className="grid gap-4 sm:grid-cols-2">{field("price", ar ? `السعر (${currency})` : `Price (${currency}, ${currencyDigits(currency)} decimals)`)}{field("oldPrice", ar ? `السعر القديم (${currency}، اختياري)` : `Old Price (${currency}, optional)`)}</div>}
      {field("description", copy("Description"), true)}
      <fieldset className="grid min-w-0 gap-3 rounded-xl border border-[color:var(--border)] p-3">
        <legend className="px-1 text-sm font-bold">{ar ? "روابط الصور" : "Image links"}</legend>
        {field("imageUrl", copy("Primary Image URL"))}
        {field("images", copy("Additional Image URLs — one per line"), true)}
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">{field("preparationTime", ownerText((ar ? "ar" : "en"), "Preparation Time (minutes)"))}{field("calories", ownerText((ar ? "ar" : "en"), "Calories"))}</div>
      <div className="grid gap-3 sm:grid-cols-2"><label className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4"><span>{ownerText((ar ? "ar" : "en"), "Available")}</span><input type="checkbox" checked={form.isAvailable} disabled={busy} onChange={(event) => setForm({ ...form, isAvailable: event.target.checked })} className="size-5 accent-[color:var(--primary)]" /></label><label className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.035] p-4"><span>{ownerText((ar ? "ar" : "en"), "Featured")}</span><input type="checkbox" checked={form.isFeatured} disabled={busy} onChange={(event) => setForm({ ...form, isFeatured: event.target.checked })} className="size-5 accent-[color:var(--primary)]" /></label></div>
      {modalError ? <p role="alert" className="text-sm text-red-200">{modalError}</p> : null}<div className="owner-form-actions"><ActionButton variant="ghost" disabled={busy} onClick={closeModal}>{ownerText((ar ? "ar" : "en"), "Cancel")}</ActionButton><ActionButton type="submit" disabled={busy}>{busy ? ownerText((ar ? "ar" : "en"), "Saving…") : ownerText((ar ? "ar" : "en"), "Save Product")}</ActionButton></div>
    </form></DashboardModal>
    <DashboardModal open={deleteTarget !== null} title={ownerText((ar ? "ar" : "en"), "Delete Product")} onClose={closeModal}><p>{ownerText((ar ? "ar" : "en"), "Delete")}{" "}<strong>{deleteTarget?.name}</strong>{ownerText((ar ? "ar" : "en"), "? This cannot be undone.")}</p><p className="mt-2 text-sm text-[color:var(--text-muted)]">{ownerText((ar ? "ar" : "en"), "Products used by historical Orders cannot be permanently deleted.")}</p>{modalError ? <p role="alert" className="mt-4 text-sm text-red-200">{modalError}</p> : null}<div className="mt-6 flex flex-wrap justify-end gap-3"><ActionButton variant="ghost" disabled={busy} onClick={closeModal}>{ownerText((ar ? "ar" : "en"), "Cancel")}</ActionButton>{deleteConflict ? <ActionButton disabled={busy} onClick={() => void makeUnavailable()}>{busy ? ownerText((ar ? "ar" : "en"), "Saving…") : ownerText((ar ? "ar" : "en"), "Mark Unavailable")}</ActionButton> : <ActionButton variant="danger" disabled={busy} onClick={() => void remove()}>{busy ? ownerText((ar ? "ar" : "en"), "Deleting…") : ownerText((ar ? "ar" : "en"), "Delete Product")}</ActionButton>}</div></DashboardModal>
    <DashboardModal open={imageTarget !== null} title={imageTarget ? productImagesTitle(locale, imageTarget.name) : ownerText((ar ? "ar" : "en"), "Product images")} onClose={() => { if (!galleryBusy) { setImageTarget(null); setGalleryError(""); } }}>
      {imageTarget && <div className="grid gap-3">
        <ActionButton variant="ghost" onClick={() => { setImageTarget(null); setGalleryError(""); void openEdit(imageTarget, true); }}>{ar ? "تعديل روابط الصور" : "Edit image links"}</ActionButton>
        <OwnerImageUpload target={{ kind: "product", id: imageTarget.id }} currentUrl={imageTarget.imageUrl} onChanged={(url) => {
          setImageTarget({ ...imageTarget, imageUrl: url });
          setProducts((items) => items.map((item) => item.id === imageTarget.id ? { ...item, imageUrl: url } : item));
          refreshProducts();
        }} />
        {imageTarget.images.length < 10 ? <OwnerImageUpload target={{ kind: "gallery", id: imageTarget.id }} currentUrl={null} onChanged={(url) => {
          if (url && !imageTarget.images.includes(url)) {
            const images = [...imageTarget.images, url];
            setImageTarget({ ...imageTarget, images });
            setProducts((items) => items.map((item) => item.id === imageTarget.id ? { ...item, images } : item));
            refreshProducts();
          }
        }} /> : <p className="text-sm text-[color:var(--text-muted)]">{ownerText((ar ? "ar" : "en"), "This product has 10 additional images. Remove one before uploading another.")}</p>}
        {imageTarget.images.length > 0 && <div><h3 className="text-sm font-semibold">{ownerText((ar ? "ar" : "en"), "Additional images")}</h3><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">{imageTarget.images.map((url, index) =>
          <div className="rounded-lg border border-white/10 p-2" key={url}>
            <OwnerImagePreview src={url} label={productImageLabel(locale, imageTarget.name, index + 1)} />
            {mediaAvailable && isManagedImage(url) && <button type="button" className="mt-2 min-h-10 text-sm text-red-200 underline disabled:opacity-50" disabled={galleryBusy} onClick={() => void removeGalleryImage(url)}>{ownerText((ar ? "ar" : "en"), "Remove image")}</button>}
          </div>)}</div></div>}
        {galleryError && <p role="alert" className="text-sm text-red-200">{galleryError}</p>}
      </div>}
    </DashboardModal>
  </section>;
}
