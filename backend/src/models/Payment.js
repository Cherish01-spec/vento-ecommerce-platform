import mongoose from 'mongoose';
import { integer, methods, paymentStates, ref, settlementCurrency, text } from './fields.js';

const schema = new mongoose.Schema({
  orderId: { ...ref('Order'), unique: true }, userId: ref('User'),
  idempotencyKey: text, requestHash: text,
  provider: { ...text, enum: methods },
  providerSessionId: { type: String, unique: true, sparse: true },
  checkoutUrl: String, paymentIntentId: String, refundId: String,
  amountCents: integer(), currency: settlementCurrency, status: { ...text, enum: paymentStates },
}, { timestamps: true });
schema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
schema.index({ status: 1, updatedAt: 1 });
export const Payment = mongoose.model('Payment', schema);
