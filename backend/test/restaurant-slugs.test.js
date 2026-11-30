import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import Restaurant from '../src/models/Restaurant.js';
import { reservedRestaurantSlugs, isAvailableRestaurantSlug } from '../../shared/restaurant-slugs.mjs';
import { createPlatformRestaurant, InvalidAdminInput } from '../src/services/platformRestaurants.js';
import { provisionRestaurantOwner } from '../src/services/provisionRestaurantOwner.js';
import { auditRestaurantSlugs } from '../src/cli/audit-restaurant-slugs.js';

test('reserved slugs reject creation and changed document slugs case-insensitively', async () => {
  for (const slug of reservedRestaurantSlugs) {
    assert.equal(isAvailableRestaurantSlug(` ${slug.toUpperCase()} `), false);
    await assert.rejects(new Restaurant({ name: 'Restaurant', slug: slug.toUpperCase(), currency: 'EGP' }).validate());
    const existing = Restaurant.hydrate({ name: 'Restaurant', slug: 'salam', currency: 'EGP' });
    existing.slug = slug;
    await assert.rejects(existing.validate());
  }
  for (const slug of ['salam', 'salam-cairo', 'admin-cafe']) {
    await assert.doesNotReject(new Restaurant({ name: 'Restaurant', slug, currency: 'EGP' }).validate());
  }
});

test('legacy reserved slugs retain their identity when unrelated settings change', async () => {
  const existing = Restaurant.hydrate({ _id: new mongoose.Types.ObjectId(), name: 'Legacy', slug: 'admin', currency: 'EGP' });
  existing.name = 'Legacy restaurant';
  await assert.doesNotReject(existing.validate());
  assert.equal(existing.slug, 'admin');
  existing.slug = 'salam';
  await assert.doesNotReject(existing.validate());
});

test('Admin and CLI provisioning reject reserved names before database access', async () => {
  for (const slug of ['ADMIN', 'Dashboard', 'r', 'menu', 'En', 'ar']) {
    await assert.rejects(createPlatformRestaurant(null, null, {
      restaurant: { name: 'Restaurant', slug, currency: 'EGP' },
      owner: { name: 'Owner', email: 'owner@example.test', password: 'Safe password 123!' },
    }), InvalidAdminInput);
    await assert.rejects(provisionRestaurantOwner({
      restaurant: { name: 'Restaurant', slug, currency: 'EGP' },
      owner: { name: 'Owner', email: 'owner@example.test' }, password: 'Safe password 123!',
    }), { code: 'INVALID_INPUT' });
  }
});

test('read-only audit reports every conflicting record without model initialization or writes', async () => {
  const connection = { name: 'audit-test', db: { collection(name) {
    assert.equal(name, 'restaurants');
    return { find(filter, options) {
      assert.deepEqual(filter, {});
      assert.deepEqual(options, { projection: { slug: 1 } });
      return { async toArray() { return [{ _id: '1', slug: 'salam' }, { _id: '2', slug: 'ADMIN' }, { _id: '3', slug: 'bad slug' }]; } };
    } };
  } } };
  assert.deepEqual(await auditRestaurantSlugs(connection), { database: 'audit-test', checked: 3,
    conflicts: [{ id: '2', slug: 'ADMIN', reason: 'reserved' }, { id: '3', slug: 'bad slug', reason: 'invalid' }] });
});
