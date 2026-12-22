import { Schema } from 'mongoose';

export const ref = name => ({ type: Schema.Types.ObjectId, ref: name, required: true });
export const integer = (min = 0) => ({ type: Number, min, validate: Number.isSafeInteger, required: true });
export const text = { type: String, trim: true, required: true };
// Older SKUs and coupons have no tag. Never give them the new-document default on hydration.
export const catalogCurrency = {
  type: String, enum: ['inr'],
  default() { return this.isNew ? 'inr' : undefined; },
  required() { return this.isNew; },
};
// Historical orders and payments can still be fulfilled or refunded in their recorded currency.
export const settlementCurrency = {
  ...text, default: 'inr', immutable: true,
  validate(value) { return value === 'inr' || (this.isNew === false && value === 'usd'); },
};
export const line = new Schema({ variantId: ref('ProductVariant'), quantity: integer(1) }, { _id: false });
export const shipping = {
  label: { type: String, trim: true }, recipientName: text, phone: text, line1: text,
  line2: { type: String, trim: true }, city: text, state: text, postalCode: text, country: text,
};
export const methods = ['STRIPE', 'DEMO_SIM', 'COD'];
export const paymentStates = [
  'PENDING', 'DUE', 'PAID', 'FAILED', 'EXPIRED', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED',
];
