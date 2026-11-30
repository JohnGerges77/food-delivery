import assert from 'node:assert/strict';
import test from 'node:test';
import { readdirSync } from 'node:fs';
import { storefrontPath, storefrontUrl, storefrontPage } from '../src/lib/storefront-url.ts';
import { storefrontSitemap } from '../src/lib/storefront-sitemap.ts';
import { isReservedRestaurantSlug } from '../../shared/restaurant-slugs.mjs';

test('all restaurants use clean paths and absolute sharing/QR URLs in both locales', () => {
  for (const slug of ['salam', 'savora-demo', 'another-restaurant']) {
    assert.equal(storefrontPath(slug), `/${slug}`);
    assert.equal(storefrontPath(slug, '/#contact'), `/${slug}#contact`);
    for (const locale of ['en', 'ar']) {
      for (const path of ['/', '/menu', '/about', '/cart', '/checkout', '/menu/507f1f77bcf86cd799439012']) {
        assert.equal(storefrontUrl('https://savora.example', locale, slug, path),
          `https://savora.example/${locale}/${slug}${path === '/' ? '' : path}`);
      }
    }
  }
  assert.throws(() => storefrontPath('ADMIN'));
  assert.throws(() => storefrontPath('../other'));
  assert.throws(() => storefrontUrl('https://savora.example', 'fr', 'salam'));
});

test('route selection accepts only existing storefront pages and exact product IDs', () => {
  assert.equal(storefrontPage(), 'home');
  for (const path of ['menu', 'about', 'cart', 'checkout']) assert.equal(storefrontPage([path]), path);
  assert.equal(storefrontPage(['menu', '507f1f77bcf86cd799439012']), 'product');
  for (const segments of [['dashboard'], ['menu', 'invalid'], ['menu', '507f1f77bcf86cd799439012', 'extra']]) {
    assert.equal(storefrontPage(segments), null);
  }
});

test('every existing platform and legacy public first segment is reserved', () => {
  const localeRoot = new URL('../src/app/[locale]/', import.meta.url);
  const segments = readdirSync(localeRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory() && !entry.name.startsWith('(')).map((entry) => entry.name);
  for (const group of ['(public)', '(dashboard)']) {
    for (const entry of readdirSync(new URL(`${group}/`, localeRoot), { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith("[") && !entry.name.startsWith("(")) segments.push(entry.name);
      if (entry.isDirectory() && entry.name === "(storefront)") {
        for (const child of readdirSync(new URL(`${group}/${entry.name}/`, localeRoot), { withFileTypes: true })) {
          if (child.isDirectory() && !child.name.startsWith("[")) segments.push(child.name);
        }
      }
    }
  }
  for (const segment of [...segments, 'login', 'register', 'pricing', 'features', 'contact', 'api', 'auth', 'settings', 'account', 'r', 'en', 'ar']) {
    assert.equal(isReservedRestaurantSlug(segment.toUpperCase()), true, segment);
  }
});

test('tenant sitemap uses clean bilingual URLs and excludes checkout, cart and private routes', () => {
  const xml = storefrontSitemap('https://savora.example', 'salam', ['507f1f77bcf86cd799439012']);
  assert.equal((xml.match(/<url>/g) ?? []).length, 8);
  assert.match(xml, /https:\/\/savora.example\/ar\/salam\/menu\/507f1f77bcf86cd799439012/);
  assert.doesNotMatch(xml, /\/r\/|checkout|cart|dashboard|admin/);
});
