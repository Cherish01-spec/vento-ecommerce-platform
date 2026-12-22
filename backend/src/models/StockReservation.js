import mongoose from 'mongoose';
import { line, ref, text } from './fields.js';

const schema = new mongoose.Schema({
  checkoutId: { ...ref('Order'), unique: true },
  userId: ref('User'),
  items: { type: [line], validate: items => items.length > 0 },
  status: { ...text, enum: ['HELD', 'COMMITTED', 'RELEASED'], default: 'HELD' },
  expiresAt: { type: Date, required: true },
}, { collection: 'stock_reservations', timestamps: true });

// The worker must reverse stock and coupon counters before a hold can be retired.
schema.index({ status: 1, expiresAt: 1 });
export const StockReservation = mongoose.model('StockReservation', schema);
