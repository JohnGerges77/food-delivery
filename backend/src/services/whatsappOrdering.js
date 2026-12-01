import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { restaurantPhoneText } from '../../../shared/restaurant-phone.mjs';

export function normalizeRestaurantPhone(value) {
  const text = restaurantPhoneText(value);
  if (!text) return text;
  const phone = parsePhoneNumberFromString(text, { defaultCountry: 'EG', extract: false });
  return phone?.isValid() && !phone.isNonGeographic() && /^\+[1-9]\d{6,14}$/.test(phone.number) ? phone.number : null;
}

// Legacy saved destinations and the Beta allowlist retain their existing rules.
// Geographic E.164 calling codes, including shared numbering plans.
const callingCodes = new Set((
  '1 7 20 27 30 31 32 33 34 36 39 40 41 43 44 45 46 47 48 49 ' +
  '51 52 53 54 55 56 57 58 60 61 62 63 64 65 66 81 82 84 86 90 91 92 93 94 95 98 ' +
  '211 212 213 216 218 220 221 222 223 224 225 226 227 228 229 ' +
  '230 231 232 233 234 235 236 237 238 239 240 241 242 243 244 245 246 247 248 249 ' +
  '250 251 252 253 254 255 256 257 258 260 261 262 263 264 265 266 267 268 269 ' +
  '290 291 297 298 299 350 351 352 353 354 355 356 357 358 359 370 371 372 373 374 375 376 377 378 380 381 382 383 385 386 387 389 ' +
  '420 421 423 500 501 502 503 504 505 506 507 508 509 590 591 592 593 594 595 596 597 598 599 ' +
  '670 672 673 674 675 676 677 678 679 680 681 682 683 685 686 687 688 689 690 691 692 ' +
  '850 852 853 855 856 880 886 960 961 962 963 964 965 966 967 968 970 971 972 973 974 975 976 977 992 993 994 995 996 998'
).split(' '));

export function normalizeWhatsAppNumber(value) {
  if (typeof value !== 'string' || value.length > 80) return null;
  const text = value.trim();
  const link = /^https:\/\/wa\.me\/([0-9]+)\/?$/i.exec(text);
  const phone = /^\+[1-9][0-9 ()-]+$/.test(text) ? text.replace(/[+ ()-]/g, '') : null;
  const digits = link?.[1] ?? phone;
  if (!digits || !/^[1-9][0-9]{6,14}$/.test(digits)) return null;
  if (![1, 2, 3].some(length => digits.length >= length + 4 &&
      callingCodes.has(digits.slice(0, length)))) return null;
  return 'https://wa.me/' + digits;
}

export function betaWhatsAppPolicy(value) {
  if (!value) return new Map();
  try {
    const entries = JSON.parse(value);
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) return new Map();
    const routes = new Map();
    for (const [slug, number] of Object.entries(entries)) {
      const target = normalizeWhatsAppNumber(number);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
          typeof number !== 'string' || !/^\+[1-9][0-9]{6,14}$/.test(number) || !target) return new Map();
      routes.set(slug, target);
    }
    return routes;
  } catch {
    return new Map();
  }
}

export function allowedWhatsAppTarget(slug, value, betaTargets) {
  const target = normalizeWhatsAppNumber(value);
  return target && (!betaTargets || betaTargets.get(slug) === target) ? target : null;
}

export function restaurantWhatsAppTarget(restaurant, betaTargets) {
  if (restaurant.deliverySettings?.deliveryAvailable === false ||
      restaurant.deliverySettings?.whatsappOrderingEnabled !== true) return null;
  return allowedWhatsAppTarget(restaurant.slug, restaurant.socialLinks?.whatsapp, betaTargets);
}
