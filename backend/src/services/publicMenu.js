import mongoose from 'mongoose';
import RestaurantSchema from '../models/Restaurant.js';
import CategorySchema from '../models/Category.js';
import ProductSchema from '../models/Product.js';
import { effectiveOrdering } from './restaurantOrdering.js';
import { normalizeWhatsAppNumber } from './whatsappOrdering.js';
import { timeMongoRead, timePublicDto, timePublicOperation } from '../observability/publicTiming.js';

export class InvalidPublicRequest extends Error {
  constructor() { super('Invalid public request'); }
}

export class PublicRestaurantNotFound extends Error {
  constructor() { super('Not found'); }
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

function invalid() { throw new InvalidPublicRequest(); }

export function normalizePublicSlug(value) {
  if (typeof value !== 'string' || value.length > 255) invalid();
  const slug = value.trim().toLowerCase();
  if (!SLUG.test(slug)) invalid();
  return slug;
}

function pagination(query, allowed, defaultLimit) {
  if (query === null || typeof query !== 'object' || Array.isArray(query)) invalid();
  for (const key of Object.keys(query)) if (!allowed.includes(key)) invalid();
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? defaultLimit : Number(query.limit);
  if (query.page !== undefined &&
      (typeof query.page !== 'string' || !/^[1-9]\d{0,3}$/.test(query.page))) invalid();
  if (query.limit !== undefined &&
      (typeof query.limit !== 'string' || !/^[1-9]\d{0,2}$/.test(query.limit))) invalid();
  if (page > 1000 || limit > 100) invalid();
  return { page, limit };
}

export function parsePublicCategoriesQuery(query) {
  return pagination(query, ['page', 'limit'], 50);
}

export function parsePublicProductsQuery(query) {
  const { page, limit } = pagination(query,
    ['page', 'limit', 'categoryId', 'isFeatured', 'sort'], 20);
  const filters = Object.create(null);
  if (query.categoryId !== undefined) {
    if (typeof query.categoryId !== 'string' || !OBJECT_ID.test(query.categoryId)) invalid();
    filters.categoryId = new mongoose.Types.ObjectId(query.categoryId);
  }
  if (query.isFeatured !== undefined) {
    if (!['true', 'false'].includes(query.isFeatured)) invalid();
    filters.isFeatured = query.isFeatured === 'true';
  }
  const sort = query.sort ?? 'name';
  if (!['name', '-name', 'price', '-price', 'createdAt', '-createdAt'].includes(sort)) invalid();
  return { page, limit, sort, filters };
}

export function serializePublicRestaurant(restaurant, { checkoutEnabled = true, betaWhatsAppTargets } = {}) {
  const ordering = effectiveOrdering(restaurant, { checkoutEnabled, betaWhatsAppTargets });
  const whatsapp = restaurant.socialLinks?.whatsapp;
  return {
    name: restaurant.name, slug: restaurant.slug,
    storefrontTheme: restaurant.storefrontTheme ?? 'savora-classic',
    heroProduct: restaurant.heroProduct ?? null,
    heroProductSelected: Boolean(restaurant.heroProductId),
    description: restaurant.description ?? null, logoUrl: restaurant.logoUrl ?? null,
    aboutImageUrl: restaurant.aboutImageUrl ?? null,
    heroImageUrl: restaurant.heroImageUrl || null,
    menuHeroImageUrl: restaurant.menuHeroImageUrl || null,
    currency: restaurant.currency, phone: restaurant.phone ?? null,
    contactEmail: restaurant.contactEmail ?? null, address: restaurant.address ?? null,
    openingHours: restaurant.openingHours ?? null,
    deliverySettings: {
      deliveryFee: restaurant.deliverySettings?.deliveryFee ?? null,
      minimumOrder: restaurant.deliverySettings?.minimumOrder ?? null,
      estimatedDeliveryTime: restaurant.deliverySettings?.estimatedDeliveryTime ?? null,
      deliveryAvailable: restaurant.deliverySettings?.deliveryAvailable ?? true,
    },
    onlineOrderingEnabled: ordering.enabled,
    checkoutAvailability: ordering.availability,
    whatsappOrderingAvailable: Boolean(ordering.whatsappTarget),
    socialLinks: {
      facebook: restaurant.socialLinks?.facebook ?? null,
      instagram: restaurant.socialLinks?.instagram ?? null,
      whatsapp: betaWhatsAppTargets || whatsapp?.startsWith('+')
        ? normalizeWhatsAppNumber(whatsapp) : whatsapp ?? null,
    },
    branding: {
      brandName: restaurant.branding?.brandName ?? null,
      primaryColor: restaurant.branding?.primaryColor || null,
    },
  };
}

export function serializePublicCategory(category) {
  return {
    id: String(category._id), name: category.name, slug: category.slug,
    description: category.description ?? null, imageUrl: category.imageUrl ?? null,
    sortOrder: category.sortOrder,
  };
}

export function serializePublicProduct(product) {
  const variants = Array.from(product.variants ?? []).map((v) => ({ id: String(v._id), name: v.name, price: v.price, isAvailable: v.isAvailable, sortOrder: v.sortOrder }))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  const available = variants.filter((v) => v.isAvailable);
  return {
    id: String(product._id), categoryId: String(product.categoryId),
    name: product.name, slug: product.slug,
    description: product.description ?? null, price: product.price,
    oldPrice: variants.length ? null : product.oldPrice ?? null, imageUrl: product.imageUrl ?? null,
    images: Array.from(product.images ?? []), isFeatured: product.isFeatured,
    preparationTime: product.preparationTime ?? null, calories: product.calories ?? null,
    variants, startingPrice: variants.length ? (available.length ? Math.min(...available.map((v) => v.price)) : null) : product.price,
  };
}

function modelsFor(connection) {
  if (!connection || connection.readyState !== 1) throw new Error('Database unavailable');
  return {
    Restaurant: connection.models.Restaurant ?? connection.model('Restaurant', RestaurantSchema.schema),
    Category: connection.models.Category ?? connection.model('Category', CategorySchema.schema),
    Product: connection.models.Product ?? connection.model('Product', ProductSchema.schema),
  };
}

export async function resolvePublicRestaurant(connection, slug, { includeHero = true } = {}) {
  const normalized = normalizePublicSlug(slug);
  const { Restaurant } = modelsFor(connection);
  const restaurant = await timePublicOperation('restaurant', () => timeMongoRead(() =>
    Restaurant.findOne({ slug: normalized, status: { $ne: 'suspended' } })
    .select('_id name slug status onlineOrderingEnabled storefrontTheme heroProductId heroImageUrl menuHeroImageUrl description logoUrl aboutImageUrl currency phone contactEmail address openingHours deliverySettings socialLinks branding')
    .lean()));
  if (!restaurant) throw new PublicRestaurantNotFound();
  const hero = includeHero && await publicHeroProduct(connection, restaurant);
  if (hero) restaurant.heroProduct = hero;
  return restaurant;
}

async function publicHeroProduct(connection, restaurant) {
  if (!restaurant.heroProductId) return null;
  const { Product, Category } = modelsFor(connection);
  return timePublicOperation('hero', async () => {
    const product = await timeMongoRead(() => Product.findOne({ _id: restaurant.heroProductId,
      restaurantId: restaurant._id, isAvailable: true }).lean());
    if (!product || (product.variants?.length && !product.variants.some((v) => v.isAvailable))) return null;
    const visible = await timeMongoRead(() => Category.exists({ _id: product.categoryId,
      restaurantId: restaurant._id, isActive: true }));
    return visible ? timePublicDto(() => serializePublicProduct(product)) : null;
  });
}

export async function listPublicCatalog(connection, restaurant) {
  const [categories, { featured, ...listing }, heroProduct] = await Promise.all([
    listPublicCategories(connection, restaurant, { limit: '100' }),
    listPublicProducts(connection, restaurant, { limit: '100' }, { includeFeatured: true }),
    publicHeroProduct(connection, restaurant),
  ]);
  return { categories, listing, featured, heroProduct };
}

export async function findPublicProduct(connection, restaurant, id) {
  if (!OBJECT_ID.test(id)) throw new PublicRestaurantNotFound();
  const { Product, Category } = modelsFor(connection);
  const product = await timePublicOperation('product', () => timeMongoRead(() => Product.findOne({ _id: id, restaurantId: restaurant._id, isAvailable: true,
    $or: [{ 'variants.0': { $exists: false } }, { variants: { $elemMatch: { isAvailable: true } } }],
  }).select('_id categoryId name slug description price oldPrice imageUrl images isFeatured preparationTime calories variants').lean()));
  if (!product) throw new PublicRestaurantNotFound();
  const category = await timePublicOperation('category', () => timeMongoRead(() =>
    Category.findOne({ _id: product.categoryId, restaurantId: restaurant._id, isActive: true })
      .select('_id name slug description imageUrl sortOrder').lean()));
  if (!category) throw new PublicRestaurantNotFound();
  return timePublicDto(() => ({ product: serializePublicProduct(product), category: serializePublicCategory(category) }));
}

export async function listPublicCategories(connection, restaurant, query) {
  const { page, limit } = parsePublicCategoriesQuery(query);
  const { Category } = modelsFor(connection);
  const criteria = { restaurantId: restaurant._id, isActive: true };
  const [categories, total] = await timePublicOperation('categories', () => Promise.all([
    timeMongoRead(() => Category.find(criteria).select('_id name slug description imageUrl sortOrder')
      .sort({ sortOrder: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean()),
    timeMongoRead(() => Category.countDocuments(criteria)),
  ]));
  return timePublicDto(() => ({ categories: categories.map(serializePublicCategory),
    pagination: { page, limit, total, hasNext: page * limit < total } }));
}

export async function listPublicProducts(connection, restaurant, query, { includeFeatured = false } = {}) {
  const { page, limit, sort, filters } = parsePublicProductsQuery(query);
  const { Category, Product } = modelsFor(connection);
  const descending = sort.startsWith('-');
  const field = descending ? sort.slice(1) : sort;
  const [result] = await timePublicOperation('products', () => timeMongoRead(() => Product.aggregate([
    { $match: { restaurantId: restaurant._id, isAvailable: true, ...filters } },
    { $match: { $or: [{ 'variants.0': { $exists: false } }, { variants: { $elemMatch: { isAvailable: true } } }] } },
    { $lookup: { from: Category.collection.name, localField: 'categoryId',
      foreignField: '_id', as: 'visibleCategory' } },
    { $match: { visibleCategory: { $elemMatch: {
      restaurantId: restaurant._id, isActive: true,
    } } } },
    { $project: { categoryId: 1, name: 1, slug: 1, description: 1,
      price: 1, oldPrice: 1, imageUrl: 1, images: 1, isFeatured: 1,
      preparationTime: 1, calories: 1, createdAt: 1, variants: 1,
      effectivePrice: { $cond: [{ $gt: [{ $size: { $ifNull: ['$variants', []] } }, 0] },
        { $min: { $map: { input: { $filter: { input: '$variants', as: 'v', cond: '$$v.isAvailable' } }, as: 'v', in: '$$v.price' } } }, '$price'] } } },
    { $facet: {
      products: [
        { $sort: { [field === 'price' ? 'effectivePrice' : field]: descending ? -1 : 1, _id: 1 } },
        { $skip: (page - 1) * limit }, { $limit: limit },
      ],
      count: [{ $count: 'value' }],
      ...(includeFeatured ? { featured: [
        { $match: { isFeatured: true } }, { $sort: { name: 1, _id: 1 } }, { $limit: 5 },
      ] } : {}),
    } },
  ]).option({ maxTimeMS: 5000 })));
  const total = result.count[0]?.value ?? 0;
  return timePublicDto(() => ({ currency: restaurant.currency, products: result.products.map(serializePublicProduct),
    pagination: { page, limit, total, hasNext: page * limit < total },
    ...(includeFeatured ? { featured: result.featured.map(serializePublicProduct) } : {}),
  }));
}
