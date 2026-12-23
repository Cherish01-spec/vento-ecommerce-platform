import mongoose from 'mongoose';
import { slugPattern } from './Category.js';

const highlightSchema = new mongoose.Schema({
  label: { type: String, trim: true, required: true },
  value: { type: String, trim: true, required: true },
}, { _id: false });

const detailsSchema = new mongoose.Schema({
  features: [{ type: String, trim: true }],
  fullDescription: { type: String, trim: true },
  careWarranty: { type: String, trim: true },
}, { _id: false });

const productSchema = new mongoose.Schema({
  title: { type: String, trim: true, required: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: slugPattern },
  description: { type: String, trim: true, required: true },
  brand: { type: String, trim: true, required: true, default: 'Vento' },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  tags: [{ type: String, trim: true, lowercase: true }],
  highlights: { type: [highlightSchema], default: [] },
  details: { type: detailsSchema, default: () => ({ features: [] }) },
  serviceBadges: {
    type: [{ type: String, trim: true }],
    default: () => ['7 Days Replacement', 'Cash on Delivery', 'Vento Assured'],
  },
  deliveryEstimateDays: { type: Number, min: 1, max: 30, validate: Number.isSafeInteger, default: 4 },
  dealBadge: { type: String, trim: true },
  ratingAvg: { type: Number, min: 0, max: 5, default: 0 },
  ratingCount: { type: Number, min: 0, validate: Number.isSafeInteger, default: 0 },
  isFeatured: { type: Boolean, default: false },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

productSchema.index({ title: 'text', brand: 'text', description: 'text' }, { weights: { title: 5, brand: 2 } });
productSchema.index({ categoryId: 1, isActive: 1 });

productSchema.index({ createdAt: -1, _id: 1 });
productSchema.index({ isFeatured: 1, isActive: 1 });

export const Product = mongoose.model('Product', productSchema);
