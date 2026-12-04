import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { createTranslator } from "next-intl";

async function translator(locale) {
  const messages = JSON.parse(await readFile(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8"));
  return { messages, t: createTranslator({ locale, messages, onError: (error) => { throw error; } }) };
}

test("live storefront labels have neutral equivalents in both locales", async () => {
  const { messages: en, t: english } = await translator("en");
  const { messages: ar, t: arabic } = await translator("ar");
  assert.deepEqual(Object.keys(en.storefront).sort(), Object.keys(ar.storefront).sort());
  const labels = ["storefront.favorites", "storefront.exploreMenu", "storefront.fullMenu",
    "components.searchMenu", "storefront.noResults", "components.details"];
  assert.deepEqual(labels.map(key => english(key)),
    ["Our Favorites", "Explore the Menu", "Full Menu", "Search the Menu", "No Results Found", "Details"]);
  assert.deepEqual(labels.map(key => arabic(key)),
    ["المميز عندنا", "اكتشف المنيو", "المنيو كاملة", "ابحث في المنيو", "مفيش نتائج مطابقة", "التفاصيل"]);
});

test("localized menu counts and details preserve display numbers and catalog names", async () => {
  const { t: en } = await translator("en");
  const { t: ar } = await translator("ar");
  for (const [count, expected] of [[0, "مفيش عناصر"], [1, "عنصر واحد"], [2, "عنصرين"],
    [3, "3 عناصر"], [16, "16 عنصر"]]) {
    assert.equal(ar("storefront.itemCount", { count, countText: String(count) }), expected);
  }
  assert.equal(en("storefront.itemCount", { count: 1 }), "1 item");
  assert.equal(en("storefront.itemCount", { count: 16 }), "16 items");
  assert.equal(ar("storefront.detailsFor", { name: "شاي بالحليب" }), "تفاصيل شاي بالحليب");
  assert.equal(en("storefront.detailsFor", { name: "Oat Latte" }), "Details for Oat Latte");
});
