// First segments owned by the platform, legacy public pages, infrastructure, or locales.
// Keep this list shared by provisioning, model validation, Admin UI and public routing.
export const reservedRestaurantSlugs = Object.freeze([
  'admin', 'dashboard', 'login', 'register', 'pricing', 'features', 'contact',
  'api', 'auth', 'settings', 'account', 'r', 'en', 'ar',
  'about', 'menu', 'cart', 'checkout', 'track-order',
  '_next', '_vercel', 'favicon.ico', 'robots.txt', 'sitemap.xml',
]);

export function isReservedRestaurantSlug(value) {
  return typeof value === 'string' && reservedRestaurantSlugs.includes(value.trim().toLowerCase());
}

export function isAvailableRestaurantSlug(value) {
  return typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value.trim().toLowerCase()) &&
    !isReservedRestaurantSlug(value);
}
