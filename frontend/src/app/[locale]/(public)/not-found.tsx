import { useTranslations } from "next-intl";
export default function NotFound() {
  const t = useTranslations("storefront");
  return <main className="flex min-h-[70vh] flex-col items-center justify-center bg-[color:var(--background)] px-6 text-center text-[color:var(--text)]">
    <h1 className="text-4xl font-semibold">{t("unavailableTitle")}</h1>
    <p className="mt-4 max-w-lg text-[color:var(--text-muted)]">{t("unavailableHint")}</p>
  </main>;
}
