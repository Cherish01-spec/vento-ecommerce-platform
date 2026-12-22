import mongoose from 'mongoose';
import { ref } from './fields.js';

const schema = new mongoose.Schema({
  userId: { ...ref('User'), unique: true },
  productIds: { type: [ref('Product')], validate: ids => new Set(ids.map(String)).size === ids.length },
}, { timestamps: true });

export const Wishlist = mongoose.model('Wishlist', schema);
