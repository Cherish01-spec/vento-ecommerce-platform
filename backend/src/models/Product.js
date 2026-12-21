import mongoose from 'mongoose';
import { slugPattern } from './Category.js';

const productSchema = new mongoose.Schema({
  title: { type: String, trim: true, required: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: slugPattern },
  description: { type: String, trim: true, required: true },
  brand: { type: String, trim: true, required: true, default: 'Vento' },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  tags: [{ type: String, trim: true, lowercase: true }],
  ratingAvg: { type: Number, min: 0, max: 5, default: 0 },
  ratingCount: { type: Number, min: 0, validate: Number.isSafeInteger, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

productSchema.index({ title: 'text', brand: 'text', description: 'text' }, { weights: { title: 5, brand: 2 } });
productSchema.index({ categoryId: 1, isActive: 1 });

export const Product = mongoose.model('Product', productSchema);
