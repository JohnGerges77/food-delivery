import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import mongoose from 'mongoose';
import { createApp, handleApiError } from '../src/app.js';
import { serializeOwnerRestaurant } from '../src/routes/owner.js';
import { createOwnerTenantScope, ownerIdFilter, ownerListFilter,
  OwnerResourceNotFound } from '../src/services/ownerTenant.js';
import { InvalidRestaurantSettings, parseRestaurantSettingsPatch,
  getOwnerRestaurant, assertHeroProductEligible } from '../src/services/restaurantSettings.js';

test('tenant query helpers reject caller-constructed owner contexts', () => {
  const forged = {
    userId: new mongoose.Types.ObjectId(), restaurantId: new mongoose.Types.ObjectId(),
  };
  const resourceId = new mongoose.Types.ObjectId();
  assert.throws(() => ownerIdFilter(forged, resourceId), /Verified owner context/);
  assert.throws(() => ownerListFilter(forged), /Verified owner context/);
  assert.throws(() => createOwnerTenantScope(null, forged), /Verified owner context/);
});

test('owner restaurant serializer uses an explicit safe field list', () => {
  const restaurant = {
    _id: new mongoose.Types.ObjectId(), name: 'A', slug: 'a', currency: 'EGP',
    status: 'active', passwordHash: 'secret', tokenHash: 'secret',
    trackingTokenHash: 'secret', credentials: { password: 'secret' },
  };
  const result = serializeOwnerRestaurant(restaurant);
  assert.deepEqual(Object.keys(result), [
    'id', 'name', 'slug', 'currency', 'status', 'storefrontTheme', 'onlineOrderingEnabled', 'heroProductId', 'description', 'logoUrl', 'aboutImageUrl', 'heroImageUrl', 'menuHeroImageUrl',
    'phone', 'contactEmail', 'address', 'openingHours', 'deliverySettings',
    'socialLinks', 'branding',
  ]);
  assert.doesNotMatch(JSON.stringify(result), /secret|passwordHash|tokenHash|credentials/);
  assert.equal(result.heroImageUrl, null);
  assert.equal(result.storefrontTheme, 'savora-classic');
});

test('hero image and accent are independent, clearable settings with validated inputs', () => {
  assert.equal(parseRestaurantSettingsPatch({ menuHeroImageUrl: 'https://example.test/menu.webp' }).menuHeroImageUrl, 'https://example.test/menu.webp');
  assert.equal(parseRestaurantSettingsPatch({ menuHeroImageUrl: '' }).menuHeroImageUrl, '');
  assert.throws(() => parseRestaurantSettingsPatch({ menuHeroImageUrl: 'javascript:alert(1)' }), InvalidRestaurantSettings);
  assert.equal(parseRestaurantSettingsPatch({ heroImageUrl: 'https://example.test/hero.webp' }).heroImageUrl,
    'https://example.test/hero.webp');
  const reset = parseRestaurantSettingsPatch({ heroImageUrl: '', branding: { primaryColor: '' } });
  assert.equal(reset.heroImageUrl, '');
  assert.equal(reset['branding.primaryColor'], '');
  for (const heroImageUrl of ['/another-tenant.webp', 'https://user:pass@example.test/a', 'data:image/webp;base64,AA']) {
    assert.throws(() => parseRestaurantSettingsPatch({ heroImageUrl }), InvalidRestaurantSettings);
  }
  assert.throws(() => parseRestaurantSettingsPatch({ branding: { primaryColor: 'blue' } }), InvalidRestaurantSettings);
});

test('About image accepts external web URLs and clearing, but rejects unsafe values', () => {
  for (const aboutImageUrl of ['', 'https://example.test/about.jpg', 'http://example.test/about.jpg']) {
    assert.equal(parseRestaurantSettingsPatch({ aboutImageUrl }).aboutImageUrl, aboutImageUrl);
  }
  for (const aboutImageUrl of ['javascript:alert(1)', 'data:image/png;base64,AA', '/api/public/restaurants/a/media/000000000000000000000000/large', 'https://user:pass@example.test/a']) {
    assert.throws(() => parseRestaurantSettingsPatch({ aboutImageUrl }), InvalidRestaurantSettings);
  }
});

test('Hero selection is a nullable ObjectId and checks tenant, availability and active category', async () => {
  const restaurantId = new mongoose.Types.ObjectId();
  const productId = String(new mongoose.Types.ObjectId());
  const categoryId = new mongoose.Types.ObjectId();
  assert.equal(parseRestaurantSettingsPatch({ heroProductId: productId }).heroProductId, productId);
  assert.equal(parseRestaurantSettingsPatch({ heroProductId: null }).heroProductId, null);
  for (const heroProductId of ['bad', '', {}, 42]) {
    assert.throws(() => parseRestaurantSettingsPatch({ heroProductId }), InvalidRestaurantSettings);
  }
  let found = { categoryId };
  let active = true;
  const Product = { findOne(filter) {
    assert.deepEqual(filter, { _id: productId, restaurantId, isAvailable: true });
    return { select() { return { lean: async () => found }; } };
  } };
  const Category = { async exists(filter) {
    assert.deepEqual(filter, { _id: categoryId, restaurantId, isActive: true });
    return active;
  } };
  await assert.doesNotReject(assertHeroProductEligible(Product, Category, restaurantId, productId));
  found = null;
  await assert.rejects(assertHeroProductEligible(Product, Category, restaurantId, productId), InvalidRestaurantSettings);
  found = { categoryId }; active = false;
  await assert.rejects(assertHeroProductEligible(Product, Category, restaurantId, productId), InvalidRestaurantSettings);
});

test('restaurant settings require a verified owner context', async () => {
  await assert.rejects(() => getOwnerRestaurant(null, {
    restaurantId: new mongoose.Types.ObjectId(),
  }), /Verified owner context/);
});

test('restaurant settings patch accepts only supported scalar and nested fields', () => {
  const parsed = parseRestaurantSettingsPatch({
    name: 'New name', logoUrl: 'https://example.test/logo.png',
    deliverySettings: { deliveryFee: 4, deliveryAvailable: false },
    socialLinks: { whatsapp: 'https://wa.me/201000000000' },
    branding: { primaryColor: '#abc' },
  });
  assert.deepEqual({ ...parsed }, {
    name: 'New name', logoUrl: 'https://example.test/logo.png',
    'deliverySettings.deliveryFee': 4, 'deliverySettings.deliveryAvailable': false,
    'socialLinks.whatsapp': '+201000000000',
    'branding.primaryColor': '#abc',
  });
});

test('restaurant settings patch rejects immutable, unknown, operator, and dotted keys', () => {
  for (const body of [
    {}, { _id: 'x' }, { slug: 'another' }, { status: 'suspended' },
    { storefrontTheme: 'savora-classic' },
    { onlineOrderingEnabled: true },
    { currency: 'USD' }, { restaurantId: 'x' }, { userId: 'x' },
    { role: 'owner' }, { surprise: true }, { $set: { name: 'x' } },
    { 'deliverySettings.deliveryFee': 0 },
    { deliverySettings: { $set: { deliveryFee: 0 } } },
    { deliverySettings: { 'deliveryFee.extra': 0 } },
    JSON.parse('{"__proto__":{"polluted":true}}'),
    { branding: JSON.parse('{"constructor":{"prototype":{}}}') },
    { deliverySettings: {} }, { socialLinks: null },
  ]) {
    assert.throws(() => parseRestaurantSettingsPatch(body), InvalidRestaurantSettings);
  }
  assert.equal({}.polluted, undefined);
});

test('restaurant settings patch rejects malformed values before Mongoose casting', () => {
  for (const body of [
    { name: '  ' }, { name: 123 }, { phone: ['123'] },
    { description: 'x'.repeat(2049) }, { deliverySettings: { deliveryFee: -1 } },
    { deliverySettings: { deliveryFee: '4' } },
    { deliverySettings: { deliveryFee: null } },
    { deliverySettings: { deliveryAvailable: 'false' } },
    { socialLinks: { facebook: 'javascript:alert(1)' } },
    { socialLinks: { whatsapp: 'https://user:pass@wa.me/123' } },
    { logoUrl: '/images/logo.png' }, { branding: [] },
  ]) {
    assert.throws(() => parseRestaurantSettingsPatch(body), InvalidRestaurantSettings);
  }
});

test('owner settings normalize local and pasted numbers and reject invalid country-specific numbers', () => {
  for (const whatsapp of ['01012345678', '1012345678', '+201012345678', '00201012345678', '٠١٠ ١٢٣٤-٥٦٧٨', 'https://wa.me/201012345678']) {
    assert.equal(parseRestaurantSettingsPatch({ socialLinks: { whatsapp } })['socialLinks.whatsapp'], '+201012345678');
  }
  assert.equal(parseRestaurantSettingsPatch({ phone: '02 2345 6789' }).phone, '+20223456789');
  for (const whatsapp of ['+201612345678', '+20201012345678', '0123', '---', 'https://wa.me.example.test/201012345678']) {
    assert.throws(() => parseRestaurantSettingsPatch({ socialLinks: { whatsapp } }), InvalidRestaurantSettings);
  }
});

test('owner restaurant route requires a verified session even with forged tenant headers', async () => {
  const app = createApp({ allowedOrigins: 'http://localhost:3000' });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const url = `http://127.0.0.1:${server.address().port}/api/owner/restaurant`;
    const response = await fetch(`${url}?restaurantId=forged&userId=forged&role=owner`, {
      headers: { restaurantId: 'forged', userId: 'forged', role: 'owner' },
    });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'Unauthorized' });
    const patch = await fetch(url, { method: 'PATCH',
      headers: { Origin: 'http://localhost:3000', 'Content-Type': 'application/json',
        'X-Savora-CSRF': 'a'.repeat(64) }, body: JSON.stringify({ name: 'Forged' }) });
    assert.equal(patch.status, 401);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('owner resource misses become non-disclosing HTTP 404 responses', async () => {
  const app = express();
  app.get('/resource', () => { throw new OwnerResourceNotFound(); });
  app.use(handleApiError);
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise((resolve) => server.once('listening', resolve));
    const response = await fetch(`http://127.0.0.1:${server.address().port}/resource`);
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: 'Not found' });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
