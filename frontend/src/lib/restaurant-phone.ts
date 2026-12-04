import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";
import { parseValidRestaurantPhone, restaurantPhoneText } from "../../../shared/restaurant-phone.mjs";

export const defaultPhoneCountry: CountryCode = "EG";

function parsePhone(value: string, country: CountryCode, allowWhatsAppLink: boolean) {
  return parseValidRestaurantPhone(value, text =>
    parsePhoneNumberFromString(text, { defaultCountry: country, extract: false }), allowWhatsAppLink);
}

export function normalizeRestaurantPhone(value: string, country: CountryCode = defaultPhoneCountry,
  allowWhatsAppLink = true): string | null {
  const phone = parsePhone(value, country, allowWhatsAppLink);
  return phone === "" ? phone : phone?.number ?? null;
}

export function internationalPhoneParts(value: string, country: CountryCode = defaultPhoneCountry) {
  const phone = parsePhone(value, country, true);
  if (!phone) return null;
  const text = restaurantPhoneText(value);
  if (!text?.startsWith("+") && phone.countryCallingCode === getCountryCallingCode(country)) return null;
  const possible = phone.getPossibleCountries();
  const detected = phone.country ?? (possible.includes(country) ? country : possible[0]);
  return detected ? { country: detected, national: phone.formatNational() } : null;
}

export function phoneCountries(locale: "ar" | "en") {
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return getCountries().map(country => ({
    country,
    name: names.of(country) ?? country,
    code: `+${getCountryCallingCode(country)}`,
    flag: String.fromCodePoint(...Array.from(country, letter => 0x1f1e6 + letter.charCodeAt(0) - 65)),
  })).sort((a, b) => a.name.localeCompare(b.name, locale));
}
