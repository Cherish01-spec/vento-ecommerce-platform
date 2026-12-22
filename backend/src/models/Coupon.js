import mongoose from 'mongoose';
import { catalogCurrency, integer, text } from './fields.js';

const schema = new mongoose.Schema({
  currency: catalogCurrency,
  code: { ...text, uppercase: true, unique: true },
  type: { ...text, enum: ['PERCENT', 'FIXED'] },
  percent: { ...integer(1), max: 100, required() { return this.type === 'PERCENT'; } },
  valueCents: { ...integer(1), required() { return this.type === 'FIXED'; } },
  minSubtotalCents: { ...integer(), default: 0 },
  maxDiscountCents: { ...integer(1), required: false },
  maxUses: { ...integer(1), required: false },
  usedCount: { ...integer(), default: 0 },
  perUserLimit: { ...integer(1), required: false },
  expiresAt: Date,
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

schema.pre('validate', function () {
  const other = this.type === 'PERCENT' ? 'valueCents' : 'percent';
  if (this[other] != null) this.invalidate(other, 'Provide only one discount type.');
});

export const Coupon = mongoose.model('Coupon', schema);
