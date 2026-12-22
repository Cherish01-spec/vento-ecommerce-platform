import mongoose from 'mongoose';
import { ref, shipping } from './fields.js';

const schema = new mongoose.Schema({
  userId: ref('User'), ...shipping, isDefault: { type: Boolean, default: false },
}, { timestamps: true });
schema.index({ userId: 1, isDefault: 1 }, { unique: true, partialFilterExpression: { isDefault: true } });

export const Address = mongoose.model('Address', schema);
