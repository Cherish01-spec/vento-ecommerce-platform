import mongoose from 'mongoose';
import { line, ref } from './fields.js';

const schema = new mongoose.Schema({
  userId: { ...ref('User'), unique: true },
  items: [line],
  mergeKeys: [String],
}, { timestamps: true, optimisticConcurrency: true });

export const Cart = mongoose.model('Cart', schema);
