import assert from "node:assert/strict";
import { test } from "node:test";
import { menuHeroSources } from "../src/lib/menu-hero.ts";

test("menu hero uses restaurant images before featured photos and ignores other products", () => {
  const restaurant = { slug: "cafe", menuHeroImageUrl: "https://example.test/menu.webp", heroImageUrl: "https://example.test/home.webp" };
  const products = [{ isFeatured: false, imageUrl: "https://example.test/ordinary.webp", images: [] },
    { isFeatured: true, imageUrl: "https://example.test/featured.webp", images: [] }];
  assert.deepEqual(menuHeroSources(restaurant, products), [restaurant.menuHeroImageUrl, restaurant.heroImageUrl, products[1].imageUrl]);
  assert.deepEqual(menuHeroSources({}, products), [products[1].imageUrl]);
  assert.deepEqual(menuHeroSources({}, []), []);
  assert.deepEqual(menuHeroSources(restaurant, [{ isFeatured: true, imageUrl: "/api/public/restaurants/other/media/abc/large", images: [] }]), [restaurant.menuHeroImageUrl, restaurant.heroImageUrl]);
});
