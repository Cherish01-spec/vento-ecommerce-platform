import mongoose from 'mongoose';
import { ProductVariant } from '../models/ProductVariant.js';
import { StockReservation } from '../models/StockReservation.js';
import { ApiError } from '../middleware/errorHandler.js';
import { env } from '../config/env.js';

export function transaction(work) {
  return mongoose.connection.transaction(work, {
    readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' },
  });
}

function requireTransaction(session) {
  if (!session?.inTransaction()) throw new Error('Stock changes require an active transaction.');
}

export async function reserveStock(order, session) {
  requireTransaction(session);
  const items = order.items.map(({ variantId, quantity }) => ({ variantId, quantity }));
  // Use a stable write order when two carts overlap on several SKUs.
  items.sort((a, b) => String(a.variantId).localeCompare(String(b.variantId)));
  for (const { variantId, quantity } of items) {
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new ApiError(400, 'INVALID_QUANTITY', 'Use a positive whole quantity.');
    }
    const variant = await ProductVariant.findOneAndUpdate({
      _id: variantId, isActive: true,
      $expr: { $gte: [{ $subtract: ['$stockQty', '$reservedQty'] }, quantity] },
    }, { $inc: { reservedQty: quantity } }, { session });
    if (!variant) throw new ApiError(409, 'OUT_OF_STOCK', 'Insufficient stock.', { variantId });
  }
  return new StockReservation({
    checkoutId: order._id, userId: order.userId, items,
    expiresAt: new Date(Date.now() + env.RESERVATION_TTL_MINUTES * 60000),
  }).save({ session });
}

async function adjust(items, from, to, session) {
  for (const { variantId, quantity } of items) {
    const match = { _id: variantId };
    const changes = {};
    if (from === 'HELD') {
      match.reservedQty = { $gte: quantity };
      changes.reservedQty = -quantity;
    }
    if (to === 'COMMITTED') {
      match.stockQty = { $gte: quantity };
      changes.stockQty = -quantity;
    } else if (from === 'COMMITTED') changes.stockQty = quantity;
    const result = await ProductVariant.updateOne(match, { $inc: changes }, { session });
    if (!result.matchedCount) throw new Error('Stock reservation invariant violated.');
  }
}

export async function commitStock(checkoutId, session) {
  requireTransaction(session);
  const hold = await StockReservation.findOneAndUpdate({
    checkoutId, status: 'HELD', expiresAt: { $gt: new Date() },
  }, { status: 'COMMITTED' }, { session, returnDocument: 'before' });
  if (!hold) return false;
  await adjust(hold.items, hold.status, 'COMMITTED', session);
  return true;
}

export async function releaseStock(checkoutId, session, restoreCommitted = false) {
  requireTransaction(session);
  const hold = await StockReservation.findOneAndUpdate({
    checkoutId, status: restoreCommitted ? { $in: ['HELD', 'COMMITTED'] } : 'HELD',
  }, { status: 'RELEASED' }, { session, returnDocument: 'before' });
  if (!hold) return false;
  await adjust(hold.items, hold.status, 'RELEASED', session);
  return true;
}
