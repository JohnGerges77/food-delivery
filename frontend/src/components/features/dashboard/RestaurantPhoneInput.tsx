"use client";

import { useMemo } from "react";
import type { CountryCode } from "libphonenumber-js/max";
import { defaultPhoneCountry, internationalPhoneParts, phoneCountries } from "@/lib/restaurant-phone";
import { inputClass } from "./DashboardUI";

export function RestaurantPhoneInput({ id, label, value, country, locale, disabled, error, onChange }: {
  id: string; label: string; value: string; country: CountryCode; locale: "ar" | "en";
  disabled?: boolean; error?: string; onChange: (value: string, country: CountryCode) => void;
}) {
  const countries = useMemo(() => phoneCountries(locale), [locale]);
  const number = internationalPhoneParts(value, country);
  const selected = number?.country ?? country;
  const display = number?.national ?? value;
  const option = countries.find(item => item.country === selected);

  return <div className="min-w-0">
    <label htmlFor={id} className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--gold)]">{label}</label>
    <div dir="ltr" className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
      <div className="relative rounded-xl focus-within:ring-2 focus-within:ring-[color:var(--primary)]">
        <span aria-hidden="true" className={`${inputClass} flex h-full items-center justify-center gap-1 px-1 text-xs`}>
          {option?.flag} {option?.code} <span>▾</span>
        </span>
        <select id={`${id}-country`} value={selected} disabled={disabled}
          aria-label={locale === "ar" ? `رمز الدولة — ${label}` : `Country code — ${label}`}
          className="absolute inset-0 w-full cursor-pointer opacity-0 disabled:cursor-default"
          onChange={event => onChange(display, event.target.value as CountryCode)}>
          {countries.map(item => <option key={item.country} value={item.country}>{item.flag} {item.name} ({item.code})</option>)}
        </select>
      </div>
      <input id={id} className={`${inputClass} min-w-0`} type="tel" inputMode="tel" value={display} maxLength={2048}
        disabled={disabled} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
        onChange={event => {
          const next = event.target.value;
          const parts = internationalPhoneParts(next, selected);
          onChange(parts?.national ?? next, parts?.country ?? (next ? selected : defaultPhoneCountry));
        }} />
    </div>
    {error && <p id={`${id}-error`} className="mt-2 text-sm text-red-300">{error}</p>}
  </div>;
}
