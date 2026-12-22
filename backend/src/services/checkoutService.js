import { createHash, randomUUID } from 'node:crypto';
import { Address } from '../models/Address.js';
import { Cart } from '../models/Cart.js';
import { Category } from '../models/Category.js';
import { Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';
import { Product } from '../models/Product.js';
import { StockReservation } from '../models/StockReservation.js';
import { ApiError } from '../middleware/errorHandler.js';
import { runLazyCleanup } from '../jobs/cleanupReservations.js';
import { priceCart } from './cartService.js';
import { quote } from './pricing.js';
import { buildTrackingSnapshot, resolveDestinationCoordinates } from './routeNetwork.js';
import { reserveStock, transaction } from './stockService.js';
import { checkoutResult, confirmOrder, openStripe, requireMethod, settle } from './paymentAdapter.js';

export async function validateCoupon(userId, code) {
  const cart = await Cart.findOne({ userId });
  const { subtotalCents } = await priceCart(cart, null);
  return quote(userId, subtotalCents, code, null);
}

async function resolveCategorySlugsForItems(items) {
  const productIds = [...new Set((items ?? []).map(i => i.productId).filter(Boolean).map(String))];
  if (!productIds.length) return [];
  const products = await Product.find({ _id: { $in: productIds } }).select('categoryId').lean();
  const catIds = [...new Set(products.map(p => p.categoryId).filter(Boolean).map(String))];
  if (!catIds.length) return [];
  const categories = await Category.find().select('slug parentId').lean();
  const byId = new Map(categories.map(c => [String(c._id), c]));
  const slugs = new Set();
  for (const id of catIds) {
    let cursor = byId.get(id);
    let guard = 0;
    while (cursor && guard < 5) {
      if (cursor.slug) slugs.add(cursor.slug);
      cursor = cursor.parentId ? byId.get(String(cursor.parentId)) : null;
      guard += 1;
    }
  }
  return [...slugs];
}

export async function checkout(userId, idempotencyKey, { addressId, paymentMethod, couponCode }) {
  await runLazyCleanup();
  const key = { userId, idempotencyKey };
  const requestHash = createHash('sha256')
    .update(JSON.stringify({ addressId, paymentMethod, couponCode })).digest('hex');
  let payment = await Payment.findOne(key);
  if (!payment) {
    requireMethod(paymentMethod);
    // Resolve destination coordinates outside the MongoDB transaction so Nominatim fallback never holds DB locks.
    const preAddress = await Address.findOne({ _id: addressId, userId }).lean();
    if (!preAddress) throw new ApiError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
    const destinationCoords = await resolveDestinationCoordinates(preAddress);

    try {
      payment = await transaction(async session => {
        const replay = await Payment.findOne(key).session(session);
        if (replay) return replay;
        const address = await Address.findOne({ _id: addressId, userId }).session(session).lean();
        if (!address) throw new ApiError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
        const cart = await Cart.findOne({ userId }).session(session);
        const { items, subtotalCents } = await priceCart(cart, session);
        const amounts = await quote(userId, subtotalCents, couponCode, session, true);
        const categorySlugs = await resolveCategorySlugsForItems(items);
        const orderNumber = 'VNT-' + randomUUID();
        const now = new Date();
        const tracking = buildTrackingSnapshot({
          orderNumber,
          orderStatus: 'PENDING_PAYMENT',
          paymentStatus: 'PENDING',
          shippingAddressSnapshot: address,
          destinationCoords,
          categorySlugs,
          createdAt: now,
          updatedAt: now,
        });
        const order = new Order({
          userId, orderNumber, items, ...amounts, cartVersion: cart.__v,
          shippingAddressSnapshot: address, paymentMethod,
          orderStatus: 'PENDING_PAYMENT', paymentStatus: 'PENDING',
          tracking,
        });
        const record = new Payment({
          ...key, orderId: order._id, requestHash, provider: paymentMethod,
          amountCents: order.totalCents, currency: order.currency, status: 'PENDING',
        });
        await reserveStock(order, session);
        if (order.totalCents === 0 || paymentMethod === 'COD') {
          if (!await confirmOrder(order, record, session)) throw new ApiError(409, 'EXPIRED', 'Checkout expired.');
        }
        await order.save({ session });
        return record.save({ session });
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      payment = await Payment.findOne(key);
      if (!payment) throw error;
    }
  }
  if (payment.currency !== 'inr') {
    throw new ApiError(409, 'CHECKOUT_CURRENCY', 'Please start a new checkout in rupees.');
  }
  if (requestHash !== payment.requestHash) {
    throw new ApiError(409, 'KEY_REUSED', 'Use a new idempotency key for a changed request.');
  }
  if (payment.status === 'PENDING') requireMethod(payment.provider);
  const hold = await StockReservation.findOne({ checkoutId: payment.orderId });
  if (payment.status === 'PENDING' && hold.expiresAt <= new Date()) return settle(payment.orderId, 'PENDING');
  let order = await Order.findById(payment.orderId);
  if (payment.provider === 'STRIPE' && payment.status === 'PENDING' && !payment.providerSessionId) {
    payment = await openStripe(order, payment);
    if (hold.expiresAt <= new Date()) return settle(payment.orderId, 'PENDING');
    if (payment.status !== 'PENDING') order = await Order.findById(payment.orderId);
  }
  return checkoutResult(order, payment, hold.expiresAt);
}
