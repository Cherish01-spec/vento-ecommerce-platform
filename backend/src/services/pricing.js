import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { ApiError } from '../middleware/errorHandler.js';
import { env } from '../config/env.js';
import { inRupees } from './rupees.js';

export function totals(subtotalCents, coupon, shippingCents = env.SHIPPING_PAISE, taxBps = env.TAX_BPS) {
  const discount = coupon?.type === 'PERCENT'
    ? Number(BigInt(subtotalCents) * BigInt(coupon.percent) / 100n)
    : coupon?.valueCents ?? 0;
  const discountCents = Math.min(subtotalCents, discount, coupon?.maxDiscountCents ?? subtotalCents);
  const net = subtotalCents - discountCents;
  const taxCents = Number(BigInt(net) * BigInt(taxBps) / 10000n);
  const totalCents = net + shippingCents + taxCents;
  if (!Number.isSafeInteger(totalCents)) throw new ApiError(400, 'INVALID_AMOUNT', 'Total is too large.');
  return { subtotalCents, discountCents, shippingCents, taxCents, totalCents, currency: env.PAYMENT_CURRENCY };
}

export async function quote(userId, subtotalCents, code, session, claim = false) {
  if (!subtotalCents) throw new ApiError(409, 'EMPTY_CART', 'Add items before checkout.');
  if (!code) return totals(subtotalCents);
  const coupon = inRupees(await Coupon.findOne({ code, isActive: true }).session(session).lean());
  if (!coupon || (coupon.expiresAt && coupon.expiresAt <= new Date())
    || subtotalCents < coupon.minSubtotalCents
    || (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses)) {
    throw new ApiError(409, 'COUPON_UNAVAILABLE', 'Coupon is not available for this cart.');
  }
  if (coupon.perUserLimit != null) {
    const uses = await Order.countDocuments({
      userId, couponCode: code, orderStatus: { $ne: 'CANCELLED' },
    }).session(session);
    if (uses >= coupon.perUserLimit) throw new ApiError(409, 'COUPON_LIMIT', 'Coupon limit reached.');
  }
  // Concurrent claims write the same document. A write conflict retries the entire snapshot.
  if (claim) await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: 1 } }, { session });
  return { ...totals(subtotalCents, coupon), couponCode: code };
}

export async function releaseCoupon(order, session) {
  if (!order.couponCode) return;
  const result = await Coupon.updateOne({ code: order.couponCode, usedCount: { $gt: 0 } },
    { $inc: { usedCount: -1 } }, { session });
  if (!result.matchedCount) throw new Error('Coupon usage invariant violated.');
}
