import { getCountries, getCountryCallingCode, parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";
import { restaurantPhoneText } from "../../../shared/restaurant-phone.mjs";

export const defaultPhoneCountry: CountryCode = "EG";

function parsePhone(value: string, country: CountryCode = defaultPhoneCountry) {
  const text = restaurantPhoneText(value);
  return text ? parsePhoneNumberFromString(text, { defaultCountry: country, extract: false }) : undefined;
}

export function normalizeRestaurantPhone(value: string, country?: CountryCode): string | null {
  const text = restaurantPhoneText(value);
  if (!text) return text;
  const phone = parsePhone(value, country);
  return phone?.isValid() && !phone.isNonGeographic() && /^\+[1-9]\d{6,14}$/.test(phone.number) ? phone.number : null;
}

export function internationalPhoneParts(value: string, country: CountryCode = defaultPhoneCountry) {
  const text = restaurantPhoneText(value);
  if (!text) return null;
  const phone = parsePhoneNumberFromString(text, { defaultCountry: country, extract: false });
  if (!phone) return null;
  const valid = phone.isValid();
  if (!text.startsWith("+") && (!valid || phone.countryCallingCode === getCountryCallingCode(country))) return null;
  const possible = phone.getPossibleCountries();
  const detected = phone.country ?? (possible.includes(country) ? country : possible[0]);
  return detected ? { country: detected, national: valid ? phone.formatNational() : value } : null;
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
