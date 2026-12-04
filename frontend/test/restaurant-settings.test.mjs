import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { ApiError, clearCsrfToken } from "../src/services/api-client.ts";
import { getOwnerRestaurant, patchOwnerRestaurant, restaurantToForm, settingsPatch,
  validateSettingsForm } from "../src/services/owner-restaurant-service.ts";
import { internationalPhoneParts, normalizeRestaurantPhone, phoneCountries } from "../src/lib/restaurant-phone.ts";
import { useAuthStore } from "../src/store/auth-store.ts";

const originalFetch = globalThis.fetch;
const csrfToken = "a".repeat(64);
process.env.NEXT_PUBLIC_SAVORA_API_BASE_URL = "http://localhost:5000";

function dto(overrides = {}) {
  return {
    id: "restaurant-id", name: "Cafe", slug: "cafe", currency: "EGP", status: "active",
    description: null, logoUrl: null, phone: null, contactEmail: null, address: null, openingHours: null,
    deliverySettings: { deliveryFee: 0, minimumOrder: null, estimatedDeliveryTime: null, deliveryAvailable: false },
    socialLinks: { facebook: null, instagram: null, whatsapp: null },
    branding: { brandName: null, primaryColor: null }, ...overrides,
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

test("About image changes are isolated, clearable, and reject unsafe URLs", () => {
  const initial = dto({ aboutImageUrl: "https://example.test/old.jpg" });
  const form = restaurantToForm(initial);
  assert.deepEqual(settingsPatch({ ...form, aboutImageUrl: "https://example.test/new.jpg" }, initial), { aboutImageUrl: "https://example.test/new.jpg" });
  assert.deepEqual(settingsPatch({ ...form, aboutImageUrl: "" }, initial), { aboutImageUrl: "" });
  assert.ok(validateSettingsForm({ ...form, aboutImageUrl: "javascript:alert(1)" }, initial).aboutImageUrl);
});

test("hero image and primary color can be saved and reset independently", () => {
  const original = dto({ heroImageUrl: "https://example.test/hero.webp", storefrontTheme: "savora-aqua", logoUrl: "/logo.webp",
    branding: { primaryColor: "#89CFF0", brandName: "Cafe" } });
  const form = restaurantToForm(original);
  assert.equal(form.heroImageUrl, original.heroImageUrl);
  assert.deepEqual(settingsPatch({ ...form, heroImageUrl: "", primaryColor: "" }, original),
    { heroImageUrl: "", branding: { primaryColor: "" } });
  const invalid = validateSettingsForm({ ...form, primaryColor: "#12345", heroImageUrl: "/hero.webp" }, original);
  assert.ok(invalid.primaryColor && invalid.heroImageUrl);
});

test("menu hero is optional for legacy restaurants and can be changed or removed", () => {
  const legacy = dto();
  const form = restaurantToForm(legacy);
  assert.equal(form.menuHeroImageUrl, "");
  assert.deepEqual(settingsPatch({ ...form, menuHeroImageUrl: "https://example.test/menu.webp" }, legacy), { menuHeroImageUrl: "https://example.test/menu.webp" });
  const existing = dto({ menuHeroImageUrl: "https://example.test/menu.webp" });
  assert.deepEqual(settingsPatch({ ...restaurantToForm(existing), menuHeroImageUrl: "" }, existing), { menuHeroImageUrl: "" });
  assert.ok(validateSettingsForm({ ...form, menuHeroImageUrl: "javascript:alert(1)" }, legacy).menuHeroImageUrl);
});

test("Hero patch is isolated from branding and international WhatsApp phone normalizes per restaurant", () => {
  const selected = "507f1f77bcf86cd799439012";
  const initial = dto();
  const form = { ...restaurantToForm(initial), heroProductId: selected, whatsapp: "+٢٠ ١٢٧٨٥٢٨٦٥٦" };
  assert.deepEqual(settingsPatch(form, initial), { heroProductId: selected,
    socialLinks: { whatsapp: "+201278528656" } });
  assert.deepEqual(settingsPatch({ ...form, heroProductId: "", whatsapp: "" },
    { ...initial, heroProductId: selected }), { heroProductId: null });
});

test("WhatsApp opt-in patches the number and toggle independently from delivery and tolerates legacy URLs", () => {
  const initial = dto();
  const form = restaurantToForm(initial);
  assert.equal(form.whatsappOrderingEnabled, false);
  assert.ok(validateSettingsForm({ ...form, whatsappOrderingEnabled: true }, initial).whatsapp);
  assert.deepEqual(settingsPatch({ ...form, whatsappOrderingEnabled: true, whatsapp: "+1 (202) 555-0100" }, initial), {
    deliverySettings: { whatsappOrderingEnabled: true }, socialLinks: { whatsapp: "+12025550100" },
  });
  const legacy = dto({ socialLinks: { ...initial.socialLinks, whatsapp: "https://example.test/legacy" } });
  assert.deepEqual(settingsPatch({ ...restaurantToForm(legacy), name: "Updated" }, legacy), { name: "Updated" });
});

test("settings save and reload the same Egyptian phone and WhatsApp number in each supported format", () => {
  const initial = dto();
  const canonical = "+201070705703";
  for (const input of ["01070705703", "1070705703", canonical, "٠١٠٧٠٧٠٥٧٠٣", "۰۱۰۷۰۷۰۵۷۰۳"]) {
    const form = { ...restaurantToForm(initial), phone: input, whatsapp: input };
    assert.deepEqual(validateSettingsForm(form, initial), {});
    assert.deepEqual(settingsPatch(form, initial), { phone: canonical, socialLinks: { whatsapp: canonical } });
  }
  const reloaded = dto({ phone: canonical, socialLinks: { ...initial.socialLinks, whatsapp: canonical } });
  const form = restaurantToForm(reloaded);
  assert.equal(form.phoneCountry, "EG");
  assert.equal(form.whatsappCountry, "EG");
  assert.deepEqual(internationalPhoneParts(canonical), { country: "EG", national: "010 70705703" });
  assert.deepEqual(settingsPatch(form, reloaded), {});
  assert.equal(internationalPhoneParts("+20201070705703"), null);
});

test("phone input normalizes Egyptian formats and uses the selected country's numbering rules", () => {
  for (const value of ["01012345678", "1012345678", "+201012345678", "00201012345678", "201012345678", "٠١٠ ١٢٣٤-٥٦٧٨", "۰۱۰۱۲۳۴۵۶۷۸", "https://wa.me/201012345678?text=Hello"]) {
    assert.equal(normalizeRestaurantPhone(value), "+201012345678", value);
  }
  assert.equal(normalizeRestaurantPhone("011 44 7400 123456", "US"), "+447400123456");
  assert.equal(normalizeRestaurantPhone("07400-123456", "GB"), "+447400123456");
  assert.equal(normalizeRestaurantPhone("07400-123456", "EG"), null);
  for (const value of ["0123", "+201612345678", "---", "https://wa.me.example.test/201012345678", "+20201012345678"]) {
    assert.equal(normalizeRestaurantPhone(value), null, value);
  }
  assert.equal(phoneCountries("ar").find(item => item.country === "EG").name, "مصر");
  assert.deepEqual(internationalPhoneParts("https://wa.me/447400123456"), { country: "GB", national: "07400 123456" });
  assert.deepEqual(internationalPhoneParts("011 44 7400 123456", "US"), { country: "GB", national: "07400 123456" });
  const saved = dto({ phone: "Local extension 123", socialLinks: { whatsapp: "https://wa.me/447400123456" } });
  const form = restaurantToForm(saved);
  assert.equal(form.whatsappCountry, "GB");
  assert.equal(form.phoneCountry, "EG");
  assert.deepEqual(settingsPatch(form, saved), {});
  assert.deepEqual(settingsPatch({ ...form, phone: "02 2345 6789", whatsapp: "" }, saved), { phone: "+20223456789", socialLinks: { whatsapp: "" } });
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  clearCsrfToken();
  useAuthStore.setState({ status: "loading", context: null });
});

test("GET uses owner session, maps optional blanks and preserves valid zero and false", async () => {
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "http://localhost:5000/api/owner/restaurant");
    assert.equal(options.credentials, "include");
    assert.equal(options.cache, "no-store");
    return json({ restaurant: dto() });
  };
  const form = restaurantToForm(await getOwnerRestaurant());
  assert.equal(form.name, "Cafe");
  assert.equal(form.deliveryFee, "0");
  assert.equal(form.deliveryAvailable, false);
  assert.equal(form.minimumOrder, "");
  assert.equal(form.facebook, "");
  assert.equal(form.primaryColor, "");
});

test("PATCH sends only changed writable fields with session CSRF, then GET sees canonical values", async () => {
  const calls = [];
  const initial = dto({ deliverySettings: { deliveryFee: 0, minimumOrder: 10, estimatedDeliveryTime: "30 min", deliveryAvailable: true },
    socialLinks: { facebook: "https://facebook.com/cafe", instagram: null, whatsapp: "https://wa.me/20123456789" } });
  const form = { ...restaurantToForm(initial), name: "Cafe New", deliveryFee: "1.25", instagram: "https://instagram.com/cafe" };
  const patch = settingsPatch(form, initial);
  assert.deepEqual(patch, { name: "Cafe New", deliverySettings: { deliveryFee: 1.25 },
    socialLinks: { instagram: "https://instagram.com/cafe" } });
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith("/csrf")) return json({ csrfToken });
    if (options.method === "PATCH") {
      assert.equal(options.credentials, "include");
      assert.equal(options.headers.get("X-Savora-CSRF"), csrfToken);
      assert.deepEqual(JSON.parse(options.body), patch);
      return json({ restaurant: { ...initial, ...patch,
        deliverySettings: { ...initial.deliverySettings, ...patch.deliverySettings },
        socialLinks: { ...initial.socialLinks, ...patch.socialLinks } } });
    }
    return json({ restaurant: { ...initial, name: "Cafe New", deliverySettings: { ...initial.deliverySettings, deliveryFee: 1.25 },
      socialLinks: { ...initial.socialLinks, instagram: "https://instagram.com/cafe" } } });
  };
  const saved = await patchOwnerRestaurant(patch);
  assert.equal(saved.deliverySettings.minimumOrder, 10);
  assert.equal(saved.socialLinks.whatsapp, initial.socialLinks.whatsapp);
  assert.equal(saved.name, "Cafe New");
  assert.equal((await getOwnerRestaurant()).deliverySettings.deliveryFee, 1.25);
  assert.equal(calls.length, 3);
});

test("validation rejects invalid fields and missing amounts cannot be cleared", () => {
  const initial = dto();
  const form = { ...restaurantToForm(initial), name: " ", contactEmail: "bad", facebook: "javascript:alert(1)",
    primaryColor: "orange", deliveryFee: "", minimumOrder: "1.234" };
  const errors = validateSettingsForm(form, initial);
  for (const key of ["name", "contactEmail", "facebook", "primaryColor", "deliveryFee", "minimumOrder"]) {
    assert.ok(errors[key], key);
  }
  assert.throws(() => settingsPatch(form, initial));
  const large = { ...restaurantToForm(initial), deliveryFee: "9007199254740992" };
  assert.ok(validateSettingsForm(large, initial).deliveryFee);
});

test("failed save and network failure do not claim persistence; malformed GET has no fixture fallback", async () => {
  const form = restaurantToForm(dto());
  form.name = "Changed";
  globalThis.fetch = async (url) => url.endsWith("/csrf") ? json({ csrfToken }) : json({ error: "Invalid settings" }, 400);
  await assert.rejects(patchOwnerRestaurant(settingsPatch(form, dto())),
    (error) => error instanceof ApiError && error.status === 400);
  globalThis.fetch = async () => { throw new TypeError("offline"); };
  await assert.rejects(getOwnerRestaurant(), (error) => error instanceof ApiError && error.status === null);
  globalThis.fetch = async () => json({ restaurant: { name: "fixture?" } });
  await assert.rejects(getOwnerRestaurant(), /Invalid server response/);
});

test("expired session remains 401, and shared summary updates only for matching owner tenant", async () => {
  globalThis.fetch = async () => json({ error: "Unauthorized" }, 401);
  await assert.rejects(getOwnerRestaurant(), (error) => error instanceof ApiError && error.status === 401);
  const context = { user: { id: "owner", name: "Owner", email: "owner@example.com" },
    restaurant: { id: "restaurant-id", name: "Cafe", slug: "cafe", currency: "EGP" } };
  useAuthStore.setState({ status: "authenticated", context });
  useAuthStore.getState().updateRestaurantSummary({ ...context.restaurant, id: "foreign", name: "Wrong" });
  assert.equal(useAuthStore.getState().context.restaurant.name, "Cafe");
  useAuthStore.getState().updateRestaurantSummary({ ...context.restaurant, name: "Cafe New" });
  assert.equal(useAuthStore.getState().context.restaurant.name, "Cafe New");
});

test("403 save failure does not bypass CSRF and retry obtains a fresh token", async () => {
  let tokenCalls = 0;
  let patchCalls = 0;
  globalThis.fetch = async (url, options) => {
    if (url.endsWith("/csrf")) return json({ csrfToken: (++tokenCalls).toString(16).repeat(64) });
    patchCalls++;
    assert.equal(options.headers.get("X-Savora-CSRF"), patchCalls.toString(16).repeat(64));
    return patchCalls === 1 ? json({ error: "Request rejected" }, 403) : json({ restaurant: dto({ name: "Updated" }) });
  };
  await assert.rejects(patchOwnerRestaurant({ name: "Updated" }),
    (error) => error instanceof ApiError && error.status === 403);
  assert.equal((await patchOwnerRestaurant({ name: "Updated" })).name, "Updated");
  assert.equal(tokenCalls, 2);
});
