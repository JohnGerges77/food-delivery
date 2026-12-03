"use client";

import {
  Activity,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  MenuSquare,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { routes } from "@/lib/routes";
import { ThemeToggle } from "@/components/common/ThemeToggle";
import { ApiError } from "@/services/api-client";
import { useAuthStore } from "@/store/auth-store";
import { ownerText } from "./owner-copy";

const features = [
  { label: "Manage Orders", icon: ShoppingBag },
  { label: "Update Menu Items", icon: MenuSquare },
  { label: "Track Restaurant Activity", icon: Activity },
];

export function AdminLoginPage() {
  const locale = useLocale();
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const status = useAuthStore((state) => state.status);
  const login = useAuthStore((state) => state.login);

  useEffect(() => {
    if (status === "authenticated") router.replace(routes.dashboard);
  }, [router, status]);

  async function enterDashboard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 128) {
      setError(ownerText(locale, "Enter a valid email and password."));
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await login(email, password);
      router.replace(routes.dashboard);
    } catch (cause) {
      setError(ownerText(locale, cause instanceof ApiError && cause.status === 429 ? "Too many attempts. Please try again later." :
        cause instanceof ApiError && cause.status === null ? "Cannot reach the server. Please try again." :
        "Unable to sign in. Check your credentials and try again."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main
      className="owner-login relative isolate min-h-dvh overflow-hidden bg-[color:var(--background)] text-[color:var(--text)]"

    >
      <ThemeToggle className="absolute end-4 top-4 z-40 sm:end-6 sm:top-6" />
      <div className="absolute inset-0 -z-30 bg-[radial-gradient(circle_at_18%_22%,rgba(255,122,0,0.17),transparent_28%),radial-gradient(circle_at_88%_78%,rgba(212,160,23,0.1),transparent_28%),var(--page-gradient)]" />
      <div className="absolute inset-0 -z-20 opacity-[0.035] [background-image:linear-gradient(rgba(255,255,255,.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.8)_1px,transparent_1px)] [background-size:56px_56px]" />
      <div
        className="absolute -left-40 top-[-8rem] -z-10 size-[34rem] rounded-full bg-[color:var(--primary)]/15 blur-[110px]"
      />
      <div className="absolute -bottom-64 -right-52 -z-10 size-[38rem] rounded-full bg-[color:var(--gold)]/10 blur-[130px]" />

      <div className="mx-auto grid min-h-dvh w-full max-w-[1600px] lg:grid-cols-[1.08fr_0.92fr]">
        <section
          className="relative hidden min-h-screen flex-col justify-between overflow-hidden border-r border-white/10 px-10 py-12 lg:flex xl:px-20 xl:py-16"
        >
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(145deg,rgba(255,122,0,0.08),transparent_42%),linear-gradient(180deg,rgba(255,255,255,0.025),transparent)]" />
          <div className="absolute -right-36 top-[18%] -z-10 size-80 rounded-full border border-[color:var(--primary)]/15 shadow-[0_0_100px_rgba(255,122,0,0.12)]" />
          <div className="absolute -right-20 top-[23%] -z-10 size-52 rounded-full border border-dashed border-[color:var(--gold)]/20" />

          <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[color:var(--primary)]/30 bg-[color:var(--primary)]/10 px-4 py-2 text-[0.68rem] font-bold tracking-[0.24em] text-[color:var(--primary-light)] uppercase shadow-[0_0_32px_rgba(255,122,0,0.12)]">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-[color:var(--primary-light)] opacity-70" />
              <span className="relative inline-flex size-2 rounded-full bg-[color:var(--primary)]" />
            </span>
            {ownerText(locale, "Savora Admin Portal")}
          </div>

          <div className="my-auto max-w-2xl py-14">
            <p className="mb-5 text-xs font-semibold tracking-[0.28em] text-[color:var(--gold)] uppercase">
              {ownerText(locale, "Restaurant operations, refined")}
            </p>
            <h2 className="max-w-xl text-5xl leading-[1.02] font-semibold tracking-[-0.04em] text-balance xl:text-7xl">
              {ownerText(locale, "Manage Your Restaurant")}
              <span className="mt-2 block bg-gradient-to-r from-[color:var(--primary-light)] via-[#ffc06f] to-[color:var(--gold)] bg-clip-text text-transparent">
                {ownerText(locale, "With Confidence")}
              </span>
            </h2>
            <p className="mt-7 max-w-xl text-base leading-8 text-[color:var(--text-muted)] xl:text-lg">
              {ownerText(locale, "Monitor orders, manage products, update menus, and keep your restaurant running smoothly from one powerful dashboard.")}
            </p>

            <div className="mt-9 grid gap-3">
              {features.map(({ label, icon: Icon }) => (
                <div
                  className="group flex w-fit items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.035] px-4 py-3 text-sm font-medium backdrop-blur-sm transition-colors hover:border-[color:var(--primary)]/30 hover:bg-[color:var(--primary)]/[0.07]"
                  key={label}
                >
                  <span className="grid size-8 place-items-center rounded-xl bg-[color:var(--primary)]/12 text-[color:var(--primary-light)]">
                    <Icon aria-hidden="true" size={16} />
                  </span>
                  {ownerText(locale, label)}
                  <Check aria-hidden="true" className="ml-2 text-[color:var(--primary)]" size={15} />
                </div>
              ))}
            </div>
          </div>

        </section>

        <section className="flex min-h-dvh items-center justify-center px-4 py-14 sm:px-8 lg:px-10 xl:px-16">
          <div
            className="relative w-full max-w-[34rem] overflow-hidden rounded-xl border border-white/[0.12] bg-[linear-gradient(145deg,rgba(255,255,255,0.085),rgba(255,255,255,0.025))] p-4 shadow-[0_34px_100px_rgba(0,0,0,0.58),0_0_70px_rgba(255,122,0,0.10)] backdrop-blur-2xl sm:p-9 xl:p-11"
          >
            <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[color:var(--primary-light)]/70 to-transparent" />
            <div className="pointer-events-none absolute -right-16 -top-20 size-48 rounded-full bg-[color:var(--primary)]/12 blur-3xl" />

            <form
              className="relative"
              onSubmit={enterDashboard}

            >
              <div className="flex items-start justify-between gap-4">
                <div className="relative h-14 w-28 sm:h-20 sm:w-36 overflow-hidden rounded-xl bg-black/30">
                  <Image alt="Savora" className="scale-[1.72] object-cover object-[50%_46%]" fill sizes="144px" src="/logo.webp" loading="eager" />
                </div>
                <span className="hidden items-center gap-2 rounded-full border border-emerald-400/20 sm:inline-flex bg-emerald-400/[0.07] px-3 py-2 text-[0.62rem] font-bold tracking-[0.16em] text-emerald-300 uppercase">
                  <ShieldCheck aria-hidden="true" size={13} />
                  {ownerText(locale, "Secure Access")}
                </span>
              </div>

              <div className="mt-4 sm:mt-6">
                <h1 className="text-2xl font-semibold tracking-[-0.03em] sm:text-4xl">{ownerText(locale, "Welcome Back")}</h1>
                <p className="mt-3 text-sm leading-6 text-[color:var(--text-muted)] sm:text-base">
                  {ownerText(locale, "Sign in to access your restaurant dashboard.")}
                </p>
              </div>

              <div className="mt-5 sm:mt-7">
                <label className="mb-2.5 block text-xs font-semibold tracking-[0.14em] text-[color:var(--text-muted)] uppercase" htmlFor="admin-email">{ownerText(locale, "Email")}</label>
                <div className="group relative">
                  <Mail aria-hidden="true" className="absolute start-4 top-1/2 -translate-y-1/2 text-[color:var(--text-muted)] transition-colors group-focus-within:text-[color:var(--primary-light)]" size={18} />
                  <input className="h-12 w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--glass)] ps-12 pe-4 text-base text-[color:var(--text)] sm:text-sm outline-none transition-all placeholder:text-[color:var(--text-muted)]/50 hover:border-[color:var(--primary)]/30 focus:border-[color:var(--primary)]/55 focus:bg-[color:var(--glass-strong)] focus:shadow-[0_0_0_4px_rgba(255,122,0,0.08),0_10px_35px_rgba(0,0,0,0.12)]" id="admin-email" name="email" placeholder="admin@savora.com" type="email" autoComplete="email" maxLength={254} required />
                </div>
              </div>

              <div className="mt-5">
                <label className="mb-2.5 block text-xs font-semibold tracking-[0.14em] text-[color:var(--text-muted)] uppercase" htmlFor="admin-password">{ownerText(locale, "Password")}</label>
                <div className="group relative">
                  <LockKeyhole aria-hidden="true" className="absolute start-4 top-1/2 -translate-y-1/2 text-[color:var(--text-muted)] transition-colors group-focus-within:text-[color:var(--primary-light)]" size={18} />
                  <input className="h-12 w-full rounded-xl border border-[color:var(--border)] bg-[color:var(--glass)] px-12 text-base text-[color:var(--text)] sm:text-sm outline-none transition-all placeholder:text-[color:var(--text-muted)]/50 hover:border-[color:var(--primary)]/30 focus:border-[color:var(--primary)]/55 focus:bg-[color:var(--glass-strong)] focus:shadow-[0_0_0_4px_rgba(255,122,0,0.08),0_10px_35px_rgba(0,0,0,0.12)]" id="admin-password" name="password" placeholder={ownerText(locale, "Enter your password")} type={showPassword ? "text" : "password"} autoComplete="current-password" minLength={12} maxLength={128} required />
                  <button aria-label={ownerText(locale, showPassword ? "Hide password" : "Show password")} className="absolute end-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-[color:var(--text-muted)] transition-colors hover:bg-white/[0.06] hover:text-white" onClick={() => setShowPassword((visible) => !visible)} type="button">
                    {showPassword ? <EyeOff aria-hidden="true" size={17} /> : <Eye aria-hidden="true" size={17} />}
                  </button>
                </div>
              </div>

              {error ? <p className="mt-5 text-sm text-red-300" role="alert">{ownerText(locale, error)}</p> : null}

              <button className="group mt-7 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[color:var(--primary)] to-[color:var(--primary-light)] text-sm font-bold tracking-[0.04em] text-[color:var(--owner-login-accent)] shadow-[0_18px_46px_rgba(255,122,0,0.3)] transition-shadow hover:shadow-[0_22px_58px_rgba(255,122,0,0.48)] disabled:opacity-60" type="submit" disabled={submitting || status === "loading"}>
                {ownerText(locale, submitting ? "Signing in…" : "Login")}
                <ArrowRight aria-hidden="true" className="transition-transform group-hover:translate-x-1" size={18} />
              </button>

              <p className="mt-4 text-center text-xs leading-5 text-[color:var(--text-muted)]">
                {ownerText(locale, "Protected by Savora secure administration services.")}
              </p>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
