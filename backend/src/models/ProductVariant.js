import mongoose from 'mongoose';
import { attributePattern } from './Category.js';
import { catalogCurrency } from './fields.js';

const quantity = { type: Number, min: 0, required: true, validate: Number.isSafeInteger, default: 0 };
const paise = { type: Number, min: 1, validate: Number.isSafeInteger };

const variantSchema = new mongoose.Schema({
  currency: catalogCurrency,
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  sku: { type: String, trim: true, uppercase: true, required: true, unique: true },
  attributes: {
    type: Map, of: { type: String, trim: true, required: true, maxlength: 80 },
    default: () => ({}), required: true,
  },
  attributeKey: { type: String, required: true, select: false },
  priceCents: { ...paise, required: true },
  compareAtCents: paise,
  stockQty: quantity,
  reservedQty: quantity,
  lowStockThreshold: { ...quantity, default: 3 },
  images: [{ type: String, trim: true, required: true }],
  // Optional inspection media. Models are bundled identifiers, never remote URLs.
  finishHex: { type: String, match: /^#[0-9a-f]{6}$/i },
  modelKey: { type: String, match: /^[a-z0-9-]{1,100}$/ },
  zoomImages: { type: [String], default: undefined },
  spinFrames: { type: [String], default: undefined },
  isActive: { type: Boolean, default: true },
}, { collection: 'product_variants', timestamps: true });

variantSchema.pre('validate', function () {
  if (this.reservedQty > this.stockQty) this.invalidate('reservedQty', 'Reservations exceed stock.');
  if (this.compareAtCents != null && this.compareAtCents < this.priceCents) {
    this.invalidate('compareAtCents', 'Compare-at price is below selling price.');
  }
  if (!this.attributes) return;
  const keys = [...this.attributes.keys()].sort();
  if (keys.some(key => !attributePattern.test(key))) {
    return this.invalidate('attributes', 'Use lowercase attribute keys.');
  }
  this.attributeKey = JSON.stringify(keys.map(key => [key, this.attributes.get(key)?.toLowerCase()]));
});

variantSchema.index({ productId: 1, attributeKey: 1 }, { unique: true });
variantSchema.index({ productId: 1, isActive: 1, priceCents: 1 });

export const ProductVariant = mongoose.model('ProductVariant', variantSchema);
