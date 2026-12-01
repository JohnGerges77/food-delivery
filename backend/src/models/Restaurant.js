import mongoose from 'mongoose';
import { isReservedRestaurantSlug } from '../../../shared/restaurant-slugs.mjs';
import { normalizeRestaurantPhone } from '../services/whatsappOrdering.js';

const deliverySettingsSchema = new mongoose.Schema(
  {
    deliveryFee: { type: Number, min: 0 },
    minimumOrder: { type: Number, min: 0 },
    estimatedDeliveryTime: { type: String, trim: true },
    deliveryAvailable: { type: Boolean, default: true },
    whatsappOrderingEnabled: { type: Boolean, default: false },
  },
  { _id: false },
);

function optionalWebUrl({ phone = false } = {}) {
  return {
    type: String,
    trim: true,
    validate: {
      validator(value) {
        if (!value) return true;
        if (phone && value.startsWith('+')) return normalizeRestaurantPhone(value) === value;

        try {
          const url = new URL(value);
          return ['http:', 'https:'].includes(url.protocol) && Boolean(url.hostname);
        } catch {
          return false;
        }
      },
      message: 'Must be a valid HTTP or HTTPS URL',
    },
  };
}

const socialLinksSchema = new mongoose.Schema(
  {
    facebook: optionalWebUrl(),
    instagram: optionalWebUrl(),
    whatsapp: optionalWebUrl({ phone: true }),
  },
  { _id: false },
);

const brandingSchema = new mongoose.Schema(
  {
    brandName: { type: String, trim: true },
    primaryColor: {
      type: String,
      trim: true,
      match: [/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Must be a hex color'],
    },
  },
  { _id: false },
);

const restaurantSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Must be a valid slug'],
      validate: {
        validator(value) {
          // Existing reserved names can still save unrelated settings; never rename data here.
          if (this instanceof mongoose.Document && !this.isNew && !this.isModified('slug')) return true;
          return !isReservedRestaurantSlug(value);
        },
        message: 'Restaurant slug is reserved by the platform',
      },
    },
    description: { type: String, trim: true },
    logoUrl: { type: String, trim: true },
    aboutImageUrl: optionalWebUrl(),
    heroImageUrl: optionalWebUrl(),
    menuHeroImageUrl: optionalWebUrl(),
    phone: { type: String, trim: true },
    contactEmail: {
      type: String,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Must be a valid email address'],
    },
    address: { type: String, trim: true },
    currency: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: [/^[A-Z]{3}$/, 'Must be a three-letter uppercase currency code'],
    },
    status: { type: String, enum: ['active', 'suspended'], default: 'active' },
    onlineOrderingEnabled: { type: Boolean },
    orderDisplaySequence: { type: Number, min: 1000, validate: Number.isSafeInteger },
    storefrontTheme: { type: String, enum: ['savora-classic', 'savora-aqua', 'savora-cafe', 'savora-luxury'], default: 'savora-classic' },
    heroProductId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    openingHours: { type: String, trim: true },
    deliverySettings: deliverySettingsSchema,
    socialLinks: socialLinksSchema,
    branding: brandingSchema,
  },
  { timestamps: true },
);

restaurantSchema.index({ slug: 1 }, { unique: true });

export default mongoose.model('Restaurant', restaurantSchema);
