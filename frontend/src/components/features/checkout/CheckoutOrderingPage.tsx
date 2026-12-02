"use client";
import { cartItemKey } from "@/lib/cart-identity";

import { motion } from "framer-motion";
import {
  ClipboardList,
  MapPin,
  Phone,
  ShoppingBag,
  User,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useRef, useState } from "react";
import { StorefrontLink as Link } from "@/components/features/storefront/StorefrontLink";
import { useRouter } from "@/i18n/navigation";
import { orderReference } from "@/lib/order-reference";
import { publicMoney } from "@/lib/public-menu-presentation";
import { PublicProductImage } from "@/components/features/storefront/PublicProductImage";
import { useStorefront } from "@/components/features/storefront/StorefrontContext";
import { useCartStore } from "@/store/cart-store";
import { buildBetaCheckoutPayload, buildCheckoutPayload, checkoutUnavailableMessage, checkoutValidation,
  GuestCheckoutCoordinator, GuestCheckoutError, invalidCart, type CheckoutAvailability,
  type CheckoutErrors, type GuestCheckoutResult, type SubmissionMethod } from "@/services/guest-checkout-service";
import { emptyCheckoutDetails, updateCheckoutDetail, type CheckoutDetails } from "./checkout-details";
import { CheckoutPriceSummary } from "./CheckoutPriceSummary";

const sectionEase = [0.16, 1, 0.3, 1] as const;

const fields = [
  { name: "fullName", label: "Full Name", type: "text", icon: User },
  { name: "phone", label: "Phone Number", type: "tel", icon: Phone },
  { name: "address", label: "Address", type: "text", icon: MapPin },
  { name: "city", label: "City", type: "text", icon: MapPin },
] as const;

export function CheckoutOrderingPage({ deliveryFee, currency, slug, beta, checkoutAvailability }: {
  deliveryFee: number | null; currency: string; slug: string; beta: boolean; checkoutAvailability: CheckoutAvailability;
}) {
  const locale = useLocale();
  const isArabic = locale === "ar";
  const { restaurant, href } = useStorefront();
  const router = useRouter();
  const cartItems = useCartStore((state) => state.items);
  const tenantSlug = useCartStore((state) => state.tenantSlug);
  const items = tenantSlug === slug ? cartItems : [];
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = items.reduce((count, item) => count + item.quantity, 0);
  const [details, setDetails] = useState<CheckoutDetails>(emptyCheckoutDetails);
  const [step, setStep] = useState(beta ? 2 : 0);
  const whatsappAvailable = checkoutAvailability === "available" && restaurant.whatsappOrderingAvailable === true;
  const [selectedMethod, setMethod] = useState<SubmissionMethod>(!beta && whatsappAvailable ? "whatsapp" : "direct");
  const method = whatsappAvailable ? selectedMethod : "direct";
  const [handoffBlocked, setHandoffBlocked] = useState(false);
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [failure, setFailure] = useState<GuestCheckoutError | null>(null);
  const [sending, setSending] = useState(false);
  const [confirmation, setConfirmation] = useState<GuestCheckoutResult | null>(null);
  const aquaConfirmed = restaurant.storefrontTheme === "savora-aqua" && Boolean(confirmation);
  const cafeConfirmed = restaurant.storefrontTheme === "savora-cafe" && Boolean(confirmation);
  const compactConfirmation = aquaConfirmed || cafeConfirmed;
  const ConfirmationHeading = compactConfirmation ? "h2" : "h3";
  const handoffUrl = confirmation?.order.submissionMethod === "whatsapp" ? confirmation.whatsapp?.url : null;
  const coordinator = useRef(new GuestCheckoutCoordinator());
  const submitting = useRef(false);

  function updateDetail(field: keyof CheckoutDetails, value: string) {
    setDetails((current) => updateCheckoutDetail(current, field, value));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || confirmation || failure?.orderingDisabled || checkoutAvailability !== "available") return;
    const nextErrors: CheckoutErrors = beta ? (invalidCart(items) ? { cart: "cart" } : {}) : checkoutValidation(details, items);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || tenantSlug !== slug) {
      if (tenantSlug !== slug) setErrors((current) => ({ ...current, cart: "cart" }));
      if (!beta) setStep(0);
      return;
    }
    if (step < 2) { setStep(step + 1); return; }
    submitting.current = true;
    setSending(true);
    setFailure(null);
    try {
      const payload = beta ? buildBetaCheckoutPayload(items, method) : buildCheckoutPayload(details, items, method);
      const result = await coordinator.current.submit(slug, payload);
      setConfirmation(result);
      if (result.order.submissionMethod === "whatsapp" && result.whatsapp?.url) {
        try {
          const opened = window.open("", "_blank");
          if (!opened) setHandoffBlocked(true);
          else {
            opened.opener = null;
            opened.location.replace(result.whatsapp.url);
          }
        } catch { setHandoffBlocked(true); }
      }
      useCartStore.getState().clearSubmittedCart(slug, items);
    } catch (error) {
      const checkoutError = error instanceof GuestCheckoutError ? error :
        new GuestCheckoutError(null, "The result is unknown. Retry with the same details to recover your order.", true);
      if (checkoutError.orderingDisabled) {
        setFailure(checkoutError);
        router.replace(href("/menu"));
        return;
      }
      setFailure(checkoutError);
    } finally { submitting.current = false; setSending(false); }
  }

  function fieldError(field: keyof CheckoutDetails) {
    if (!errors[field]) return null;
    if (isArabic) return field === "phone" ? "أدخل رقم هاتف صالحًا." : "راجع هذه البيانات؛ الحقل مطلوب أو أطول من المسموح.";
    return field === "phone" ? "Enter a valid phone number." : "Check this field; it is required or too long.";
  }

  function failureMessage() {
    if (!failure) return "";
    if (!isArabic) return failure.message;
    if (failure.orderingDisabled) return "هذا المطعم يعرض المنيو فقط.";
    if (failure.uncertain) return "نتيجة الطلب غير مؤكدة. أعد المحاولة بنفس البيانات لاستعادة التأكيد؛ ربما تم حفظه بالفعل.";
    if (failure.paused) return checkoutUnavailableMessage("checkout-disabled", true);
    if (failure.status === 401 || failure.status === 403) return "رُفض الوصول لإتمام الطلب. تأكد من صلاحية دخولك إلى النسخة التجريبية ثم أعد المحاولة.";
    if (failure.status === 404) return "هذا المطعم غير متاح حاليًا.";
    if (failure.status === 409) return beta
      ? "تعذر إتمام الطلب. راجع توفر المنتجات والتوصيل والحد الأدنى للطلب وواتساب. إذا حصلت على رقم طلب، احتفظ به قبل بدء طلب جديد."
      : "تعذر إتمام الطلب: قد توجد محاولة سابقة متعارضة، أو أن المنتج أو التوصيل أو WhatsApp غير متاح. راجع البيانات قبل إعادة المحاولة.";
    if (failure.status === 429) return "محاولات كثيرة جدًا. انتظر قليلًا ثم أعد المحاولة.";
    return "تعذر حفظ الطلب. راجع البيانات وتوفر المنتجات والتوصيل، ثم أعد المحاولة.";
  }

  return (
    <main data-aqua-confirmed={aquaConfirmed ? "" : undefined} data-cafe-confirmed={cafeConfirmed ? "" : undefined} className="min-h-screen overflow-hidden bg-[color:var(--background)] text-[color:var(--text)]">
      <section className="relative isolate overflow-hidden px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_82%_20%,color-mix(in_srgb,var(--sf-primary)_18%,transparent),transparent_32%),radial-gradient(circle_at_16%_30%,rgba(212,160,23,0.1),transparent_30%),linear-gradient(135deg,rgba(31,31,31,0.86),rgba(13,13,13,1)_54%,rgba(13,13,13,1))]" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-36 bg-gradient-to-t from-[color:var(--background)] to-transparent" />
        <div className="mx-auto max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 28, filter: "blur(8px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.72, ease: sectionEase }}
          >
            <div data-ordering-page-label className="mb-6 inline-flex items-center gap-3 rounded-full border border-[color:var(--primary)]/30 bg-[color:var(--primary)]/10 px-4 py-2 text-xs font-semibold tracking-[0.24em] text-[color:var(--primary-light)] uppercase shadow-[0_0_34px_color-mix(in_srgb,var(--sf-primary)_14%,transparent)] backdrop-blur">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-[color:var(--primary)]/80" />
              {isArabic ? "إتمام الطلب" : "Checkout"}
              <span className="size-1.5 rounded-full bg-[color:var(--primary-light)] shadow-[0_0_14px_color-mix(in_srgb,var(--sf-primary)_90%,transparent)]" />
            </div>
            <h1 className="max-w-4xl text-[clamp(3rem,7vw,5.6rem)] font-semibold leading-[0.95] text-balance">
              {isArabic ? "أكمل" : "Complete Your"}{" "}
              <span className="block text-[color:var(--primary-light)]">{isArabic ? "طلب الضيف" : "Guest Order"}</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-[color:var(--text-muted)] sm:text-lg">
              {isArabic ? `راجع تفاصيل طلبك من ${restaurant.name} وأكده كضيف.` : `Review and place your guest order from ${restaurant.name}.`}
            </p>
            {beta && <p className="storefront-warning mt-4 max-w-2xl rounded-lg border px-4 py-3 text-sm leading-7">
              {isArabic ? "نسخة تجريبية عامة. الطلبات للاختبار فقط ولن يتم تجهيزها أو توصيلها. لن يتم تحصيل أي مبلغ، ولا تحتاج إلى إدخال بيانات شخصية."
                : "Public beta. Test orders will not be prepared or delivered. You will not be charged. No personal details are required."}
            </p>}
          </motion.div>
        </div>
      </section>

      <section className="px-4 pb-20 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[1fr_25rem] lg:items-start">
          <motion.form data-ordering-panel
            className="relative overflow-hidden rounded-[1.6rem] border border-white/12 bg-[linear-gradient(145deg,rgba(255,255,255,0.085),rgba(255,255,255,0.028)_58%,color-mix(in_srgb,var(--sf-primary)_5%,transparent))] p-5 shadow-[0_34px_100px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.075)] backdrop-blur-2xl sm:p-8"
            initial={{ opacity: 0, x: -28, filter: "blur(8px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.72, ease: sectionEase }}
            onSubmit={handleSubmit}
            noValidate
          >
            <div data-ordering-panel-decoration className="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full bg-[color:var(--primary)]/16 blur-3xl" />
            <div className="relative">
              {!compactConfirmation && <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                <span className="flex size-13 items-center justify-center rounded-full border border-[color:var(--primary)]/30 bg-[color:var(--primary)]/12 text-[color:var(--primary-light)]">
                  <ClipboardList aria-hidden="true" size={22} />
                </span>
                <div>
                  <h2 className="text-3xl font-semibold">{beta ? (isArabic ? "طلب تجريبي" : "Test order") : (isArabic ? "بيانات العميل" : "Customer Information")}</h2>
                  <p className="mt-1 text-sm text-[color:var(--text-muted)]">
                    {isArabic ? "طلب كضيف، لا حاجة إلى حساب." : "Guest checkout only. No account needed."}
                  </p>
                </div>
                </div>
                <Link
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] px-5 text-sm font-semibold text-[color:var(--text-muted)] transition-colors hover:border-[color:var(--primary)]/45 hover:text-[color:var(--primary-light)]"
                  href={href("/cart")}
                >
                  {isArabic ? "العودة إلى السلة" : "Back To Cart"}
                </Link>
              </div>}

              {!compactConfirmation && !beta && checkoutAvailability === "available" && <div className="mt-8 grid gap-3 rounded-[1.1rem] border border-white/10 bg-[color:var(--background)]/32 p-4 sm:grid-cols-3">
                {(isArabic ? ["التفاصيل", "المراجعة", "الإرسال"] : ["Details", "Review", "Submit"]).map((label, index) => (
                  <div className="flex items-center gap-3" key={label}>
                    <span
                      className={`flex size-9 items-center justify-center rounded-full border text-sm font-bold ${
                        index === step
                          ? "border-[color:var(--primary)] bg-[color:var(--primary)] text-[color:var(--sf-on-primary)]"
                          : "border-white/12 bg-white/[0.04] text-[color:var(--text-muted)]"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="text-sm font-semibold text-[color:var(--text)]">
                      {label}
                    </span>
                  </div>
                ))}
              </div>}

              {confirmation ? (
                <div className="mt-8 rounded-[1rem] border border-[color:var(--primary)]/35 bg-[color:var(--primary)]/10 p-6" role="status" data-testid="checkout-confirmation">
                  <ConfirmationHeading className="text-2xl font-semibold text-[color:var(--primary-light)]">{isArabic ? "تم حفظ الطلب" : "Order saved successfully"}</ConfirmationHeading>
                  <p className="mt-4 text-sm leading-7 text-[color:var(--text-muted)]">{isArabic ? "رقم الطلب" : "Order reference"}: <strong className="text-[color:var(--text)]"><bdi dir="ltr">{orderReference(confirmation.order)}</bdi></strong></p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--text-muted)]">{isArabic ? "رسوم التوصيل المؤكدة" : "Confirmed delivery fee"}: <strong className="text-[color:var(--text)]">{publicMoney(confirmation.order.deliveryFee, confirmation.order.currency, locale)}</strong></p>
                  <p className="mt-2 text-sm leading-7 text-[color:var(--text-muted)]">{isArabic ? "الإجمالي المؤكد" : "Confirmed total"}: <strong className="text-[color:var(--text)]">{publicMoney(confirmation.order.total, confirmation.order.currency, locale)}</strong></p>
                  {handoffUrl ? <>
                    <p className="mt-4 text-sm leading-7 text-[color:var(--text)]">{beta
                      ? (isArabic ? "استخدم الرابط لمعاينة رسالة الطلب التجريبي. لم تُرسل أي رسالة." : "Use the link to preview the test message. No message was sent.")
                      : handoffBlocked
                        ? (isArabic ? "تعذّر فتح WhatsApp تلقائيًا. افتحه من الزر بالأسفل وأرسل الرسالة بنفسك." : "WhatsApp could not open automatically. Use the button below and send the message yourself.")
                        : (isArabic ? "فتح WhatsApp لا يعني إرسال الرسالة. راجعها وأرسلها بنفسك." : "Opening WhatsApp does not send the message. Review and send it yourself.")}</p>
                    <a className="mt-6 inline-flex min-h-14 items-center justify-center rounded-full storefront-action px-8 text-sm font-bold text-[color:var(--sf-on-primary)]" href={handoffUrl} target="_blank" rel="noopener noreferrer">{isArabic ? "فتح WhatsApp" : "Open WhatsApp"}</a>
                  </> : confirmation.order.submissionMethod === "whatsapp" ? (
                    <p className="mt-4 text-sm leading-7 text-[color:var(--text-muted)]">{isArabic ? "واتساب غير متاح حاليًا لهذا الطلب. احتفظ برقم الطلب." : "WhatsApp is currently unavailable for this order. Keep your order reference."}</p>
                  ) : <p className="mt-4 text-sm leading-7 text-[color:var(--text-muted)]">{beta
                    ? (isArabic ? "تم حفظ الطلب التجريبي. لن يتم تحصيل أي مبلغ أو توصيل الطلب." : "Your test order is saved. You will not be charged and nothing will be delivered.")
                    : (isArabic ? "استلم المطعم طلبك في Savora. لم يتم تأكيد الدفع." : "Your order is saved in Savora. Payment has not been confirmed.")}</p>}
                  {compactConfirmation && <Link className="mt-4 inline-flex min-h-11 w-fit items-center font-bold text-[color:var(--sf-accent-ink)] underline underline-offset-4"
                    href={href("/menu")}>{isArabic ? "العودة للمنيو" : "Return to menu"}</Link>}
                </div>
              ) : checkoutAvailability !== "available" ? (
                <p className="storefront-warning mt-8 rounded-lg border p-4 text-sm leading-7" role="status">
                  {checkoutUnavailableMessage(checkoutAvailability, isArabic)}
                </p>
              ) : <>
              {step === 0 && <>
              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                {fields.map((field) => {
                  const Icon = field.icon;
                  const fieldLabel = isArabic
                    ? ({fullName: "الاسم", phone: "رقم الهاتف", address: "عنوان التوصيل", city: "المدينة"} as Record<string, string>)[field.name]
                    : field.label;

                  return (
                    <label className={field.name === "address" ? "sm:col-span-2" : ""} key={field.name}>
                      <span className="text-xs font-semibold tracking-[0.18em] text-[color:var(--gold)] uppercase">
                        {fieldLabel}
                      </span>
                      <span className="relative mt-3 block">
                        <Icon
                          aria-hidden="true"
                          className="absolute start-4 top-1/2 -translate-y-1/2 text-[color:var(--primary-light)]"
                          size={17}
                        />
                        <input
                          className="h-14 w-full rounded-[1rem] border border-white/10 bg-[color:var(--background)]/62 ps-12 pe-4 text-sm text-[color:var(--text)] outline-none shadow-[inset_0_1px_0_rgba(255,255,255,0.055)] transition-all placeholder:text-[color:var(--text-muted)]/48 focus:border-[color:var(--primary)]/70 focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--sf-primary)_13%,transparent)]"
                          name={field.name}
                          aria-invalid={Boolean(errors[field.name])}
                          value={details[field.name]}
                          onChange={(event) => updateDetail(field.name, event.currentTarget.value)}
                          placeholder={fieldLabel}
                          type={field.type}
                        />
                      </span>
                      {fieldError(field.name) && <span className="storefront-field-error mt-2 block text-xs" role="alert">{fieldError(field.name)}</span>}
                    </label>
                  );
                })}
                <label className="sm:col-span-2">
                  <span className="text-xs font-semibold tracking-[0.18em] text-[color:var(--gold)] uppercase">
                    {isArabic ? "ملاحظات" : "Notes"}
                  </span>
                  <textarea
                    className="mt-3 min-h-36 w-full resize-none rounded-[1rem] border border-white/10 bg-[color:var(--background)]/62 px-4 py-4 text-sm leading-7 text-[color:var(--text)] outline-none shadow-[inset_0_1px_0_rgba(255,255,255,0.055)] transition-all placeholder:text-[color:var(--text-muted)]/48 focus:border-[color:var(--primary)]/70 focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--sf-primary)_13%,transparent)]"
                    name="notes"
                    aria-invalid={Boolean(errors.notes)}
                    value={details.notes}
                    onChange={(event) => updateDetail("notes", event.currentTarget.value)}
                    placeholder={isArabic ? "الحساسية أو تعليمات التوصيل أو أي شيء يجب أن يعرفه المطبخ." : "Allergies, delivery instructions, or anything our kitchen should know."}
                  />
                  {fieldError("notes") && <span className="storefront-field-error mt-2 block text-xs" role="alert">{fieldError("notes")}</span>}
                </label>
              </div>
              </>}

              {step === 1 && <div className="mt-8 rounded-[1rem] border border-white/10 bg-[color:var(--background)]/32 p-5 text-sm leading-7" data-testid="checkout-review">
                <h3 className="text-xl font-semibold">{isArabic ? "مراجعة البيانات" : "Review your details"}</h3>
                <dl className="mt-4 grid gap-2 text-[color:var(--text-muted)]">
                  <div><dt className="inline font-semibold text-[color:var(--gold)]">{isArabic ? "الاسم" : "Name"}: </dt><dd className="inline">{details.fullName}</dd></div>
                  <div><dt className="inline font-semibold text-[color:var(--gold)]">{isArabic ? "الهاتف" : "Phone"}: </dt><dd className="inline">{details.phone}</dd></div>
                  <div><dt className="inline font-semibold text-[color:var(--gold)]">{isArabic ? "العنوان" : "Address"}: </dt><dd className="inline">{details.address}, {details.city}</dd></div>
                  {details.notes && <div><dt className="inline font-semibold text-[color:var(--gold)]">{isArabic ? "ملاحظات" : "Notes"}: </dt><dd className="inline">{details.notes}</dd></div>}
                </dl>
                <button className="mt-5 text-sm font-semibold text-[color:var(--primary-light)] hover:underline" onClick={() => setStep(0)} type="button">{isArabic ? "تعديل البيانات" : "Edit details"}</button>
              </div>}

              {step === 2 && (!beta || whatsappAvailable) && <div className="mt-8 rounded-[1rem] border border-white/10 bg-[color:var(--background)]/32 p-5" data-testid="checkout-methods">
                <fieldset>
                  <legend className="text-xl font-semibold">{isArabic ? "طريقة إرسال الطلب" : "Submission method"}</legend>
                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {(["whatsapp", "direct"] as const).filter((option) => option === "direct" || whatsappAvailable).map((option) => <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-[1rem] border px-4 text-sm font-semibold ${method === option ? "border-[color:var(--sf-accent-border)] bg-[color:var(--sf-accent-soft)]" : "border-[color:var(--sf-border)] bg-[color:var(--sf-surface)]"}`} key={option}>
                      <input checked={method === option} disabled={sending} name="submissionMethod" onChange={() => setMethod(option)} type="radio" value={option} />
                      {option === "direct" ? (isArabic ? "مباشر" : "Direct") : "WhatsApp"}
                    </label>)}
                  </div>
                </fieldset>
                {!whatsappAvailable && <p className="mt-3 text-sm text-[color:var(--text-muted)]">{isArabic ? "واتساب غير متاح لهذا المطعم؛ يمكنك حفظ الطلب مباشرة." : "WhatsApp is unavailable for this restaurant. You can place the order directly."}</p>}
                {method === "whatsapp" && whatsappAvailable && <p className="mt-5 text-sm leading-7 text-[color:var(--text-muted)]">{isArabic ? "فتح WhatsApp لا يعني إرسال الرسالة." : "Opening WhatsApp does not send the message."}</p>}
                {!beta && <button className="mt-4 text-sm font-semibold text-[color:var(--primary-light)] hover:underline" disabled={sending} onClick={() => setStep(1)} type="button">{isArabic ? "العودة للمراجعة" : "Back to review"}</button>}
              </div>}

              {errors.cart && <p className="storefront-field-error mt-6 rounded-lg border border-current/30 p-4 text-sm" role="alert">{isArabic ? "راجع السلة: يجب اختيار منتجات صالحة وكميات مسموحة من هذا المطعم." : "Check your cart: select valid products and quantities from this restaurant."}</p>}
              {failure && <p className="storefront-field-error mt-6 rounded-lg border border-current/30 p-4 text-sm leading-7" role="alert" data-testid="checkout-error">{failureMessage()}</p>}
              <p className="mt-7 rounded-lg border border-[color:var(--gold)]/20 bg-[color:var(--gold)]/8 p-4 text-sm leading-7 text-[color:var(--text-muted)]" role="status">
                {isArabic ? "المبالغ المعروضة تقديرية حتى يؤكد الخادم الطلب. لا يُحفظ الطلب إلا بعد خطوة الإرسال." : "Displayed amounts are provisional until the server confirms the order. Nothing is saved until you submit."}
              </p>
              <button
                className="mt-8 inline-flex min-h-14 w-full items-center justify-center rounded-full storefront-action px-8 text-sm font-bold text-[color:var(--sf-on-primary)] shadow-[0_22px_62px_color-mix(in_srgb,var(--sf-primary)_38%,transparent)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
                disabled={sending || failure?.orderingDisabled || items.length === 0 || tenantSlug !== slug}
                type="submit"
              >
                {sending ? (isArabic ? "جارٍ حفظ الطلب..." : "Saving order...") : beta ? (isArabic ? "حفظ الطلب التجريبي" : "Save test order") : step === 0 ? (isArabic ? "مراجعة الطلب" : "Review Order") : step === 1 ? (isArabic ? "المتابعة للإرسال" : "Continue to Submit") : (isArabic ? "تأكيد وحفظ الطلب" : "Confirm and Save Order")}
              </button>
              </>}
            </div>
          </motion.form>

          {!compactConfirmation && <motion.aside
            className="lg:sticky lg:top-28"
            initial={{ opacity: 0, x: 28, filter: "blur(8px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            transition={{ delay: 0.08, duration: 0.72, ease: sectionEase }}
          >
            <div data-ordering-panel className="relative overflow-hidden rounded-[1.6rem] border border-white/12 bg-[linear-gradient(145deg,rgba(255,255,255,0.09),rgba(255,255,255,0.035)_54%,color-mix(in_srgb,var(--sf-primary)_7%,transparent))] p-6 shadow-[0_34px_110px_rgba(0,0,0,0.44),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-2xl">
              <div data-ordering-panel-decoration className="pointer-events-none absolute -right-20 -top-20 size-52 rounded-full bg-[color:var(--primary)]/18 blur-3xl" />
              <div className="relative">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="text-2xl font-semibold">{isArabic ? "ملخص الطلب" : "Order Summary"}</h2>
                  <span className="rounded-full border border-[color:var(--primary)]/25 bg-[color:var(--primary)]/10 px-3 py-1 text-xs font-semibold tracking-[0.16em] text-[color:var(--primary-light)] uppercase">
                    {isArabic ? `${itemCount} عنصر` : `${itemCount} items`}
                  </span>
                </div>
                {items.length === 0 ? (
                  <div className="mt-6 rounded-lg border border-white/10 bg-white/[0.04] p-5 text-sm leading-7 text-[color:var(--text-muted)]">
                    <div className="mb-4 flex size-12 items-center justify-center rounded-full border border-[color:var(--primary)]/25 bg-[color:var(--primary)]/10 text-[color:var(--primary-light)]">
                      <ShoppingBag aria-hidden="true" size={21} />
                    </div>
                    {isArabic ? "سلتك فارغة. أضف بعض أطباقك المفضلة قبل تأكيد الطلب." : "Your cart is empty. Add a few favorites before placing an order."}
                    <Link
                      className="mt-4 inline-flex min-h-10 items-center justify-center rounded-full storefront-action px-5 text-sm font-bold text-[color:var(--sf-on-primary)]"
                      href={href("/menu")}
                    >
                      {isArabic ? "تصفح المنيو" : "Browse Menu"}
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="mt-6 grid gap-3">
                      {items.map((item) => (
                        <div className="grid grid-cols-[4rem_1fr_auto] items-center gap-3 rounded-lg border border-white/10 bg-white/[0.035] p-3" key={cartItemKey(item)}>
                          <div className="relative aspect-square overflow-hidden rounded-md">
                            <PublicProductImage
                              alt={item.name}
                              className="object-cover"
                              sizes="4rem"
                              src={item.image}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold">{item.name}{item.variantName ? ` (${item.variantName})` : ""}</div>
                            <div className="mt-1 text-xs text-[color:var(--text-muted)]">
                              {isArabic ? "الكمية" : "Qty"} {item.quantity}
                            </div>
                          </div>
                          <div className="text-sm font-semibold text-[color:var(--primary-light)]">
                            {publicMoney(item.price * item.quantity, currency, locale)}
                          </div>
                        </div>
                      ))}
                    </div>
                    {!beta && checkoutAvailability === "available" && restaurant.deliverySettings.estimatedDeliveryTime && (
                    <div className="mt-5 rounded-lg border border-[color:var(--gold)]/20 bg-[color:var(--gold)]/8 p-4">
                      <div className="text-xs font-semibold tracking-[0.18em] text-[color:var(--gold)] uppercase">
                        {isArabic ? "معلومات التوصيل" : "Delivery Information"}
                      </div>
                      <div className="mt-2 text-sm leading-7 text-[color:var(--text-muted)]">
                        {restaurant.deliverySettings.estimatedDeliveryTime}
                      </div>
                    </div>)}
                    <CheckoutPriceSummary currency={currency} deliveryFee={deliveryFee} locale={locale}
                      minimumOrder={restaurant.deliverySettings.minimumOrder} ordering={checkoutAvailability === "available"} subtotal={subtotal} />
                  </>
                )}
              </div>
            </div>
          </motion.aside>}
        </div>
      </section>
    </main>
  );
}

