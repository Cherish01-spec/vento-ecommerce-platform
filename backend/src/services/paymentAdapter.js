import { inRupees } from './rupees.js';
import { env } from '../config/env.js';
import { stripe, paymentMode } from '../config/stripe.js';
import { ApiError } from '../middleware/errorHandler.js';
import { Payment } from '../models/Payment.js';
import { Order } from '../models/Order.js';
import { Cart } from '../models/Cart.js';
import { StockReservation } from '../models/StockReservation.js';
import { transaction, commitStock, releaseStock } from './stockService.js';
import { releaseCoupon } from './pricing.js';
import { applyTrackingTransition } from './routeNetwork.js';

export function requireMethod(method) {
  if (method !== 'COD' && method !== paymentMode) {
    throw new ApiError(400, 'METHOD_UNAVAILABLE', 'Choose an available payment method.');
  }
}

export function checkoutResult(order, payment, expiresAt) {
  const { orderNumber, paymentMethod, orderStatus, paymentStatus, currency,
    subtotalCents, discountCents, shippingCents, taxCents, totalCents, tracking } = order;
  return inRupees({
    orderNumber, paymentMethod, orderStatus, paymentStatus, currency,
    subtotalCents, discountCents, shippingCents, taxCents, totalCents,
    ...(tracking && { tracking }),
    ...(paymentStatus === 'PENDING' && { expiresAt, url: payment.checkoutUrl }),
  });
}

export async function confirmOrder(order, payment, session) {
  if (!await commitStock(order._id, session)) return false;
  order.orderStatus = 'CONFIRMED';
  payment.status = order.paymentStatus = payment.provider === 'COD' && payment.amountCents > 0 ? 'DUE' : 'PAID';
  order.tracking = applyTrackingTransition(order, 'CONFIRMED');
  // Preserve the shopper's edits if they changed the cart while a payment was in flight.
  await Cart.updateOne({ userId: order.userId, __v: order.cartVersion },
    { $set: { items: [] }, $inc: { __v: 1 } }, { session });
  return true;
}

async function cancel(order, payment, reason, session) {
  if (!await releaseStock(order._id, session, reason === 'CANCELLED')) throw new Error('Missing reservation.');
  await releaseCoupon(order, session);
  order.orderStatus = 'CANCELLED';
  payment.status = order.paymentStatus = payment.status === 'PAID' && payment.amountCents > 0
    ? 'REFUND_PENDING' : reason;
  order.tracking = applyTrackingTransition(order, 'CANCELLED', {
    title: reason === 'EXPIRED' ? 'Reservation expired' : 'Order cancelled',
  });
}

function providerKey(payment, operation) {
  return ['vento', payment.userId, operation, payment.orderId].join(':');
}

// Provider calls are outside transaction retries. Persist pending refunds for the cleanup worker.
export async function retryRefund(payment) {
  if (payment.status !== 'REFUND_PENDING') return;
  let refundId;
  if (payment.provider === 'STRIPE') {
    if (!stripe || !payment.paymentIntentId) throw new Error('Stripe refund unavailable.');
    const refund = payment.refundId ? await stripe.refunds.retrieve(payment.refundId)
      : await stripe.refunds.create({ payment_intent: payment.paymentIntentId },
        { idempotencyKey: providerKey(payment, 'refund') });
    refundId = refund.id;
    if (refund.status !== 'succeeded') {
      await Payment.updateOne({ _id: payment._id, status: 'REFUND_PENDING' }, { refundId });
      if (['failed', 'canceled'].includes(refund.status)) {
        console.error('Stripe refund needs review for payment', payment._id);
      }
      return;
    }
  }
  await transaction(async session => {
    const updated = await Payment.updateOne({ _id: payment._id, status: 'REFUND_PENDING' },
      { status: 'REFUNDED', refundId }, { session });
    if (updated.matchedCount) {
      await Order.updateOne({ _id: payment.orderId }, { paymentStatus: 'REFUNDED' }, { session });
    }
  });
}

// Every terminal transition owns both the reservation and the matching payment in one snapshot.
export async function settle(orderId, action, paymentIntentId) {
  const { order, payment, expiresAt } = await transaction(async session => {
    const order = await Order.findById(orderId).session(session);
    const payment = await Payment.findOne({ orderId }).session(session);
    const hold = await StockReservation.findOne({ checkoutId: orderId }).session(session);
    if (!order || !payment || !hold) throw new ApiError(404, 'NOT_FOUND', 'Checkout not found.');
    const expired = hold.expiresAt <= new Date();
    if (order.orderStatus === 'PENDING_PAYMENT') {
      if (expired) await cancel(order, payment, 'EXPIRED', session);
      else if (action === 'SUCCESS') {
        if (!await confirmOrder(order, payment, session)) await cancel(order, payment, 'EXPIRED', session);
      } else if (action === 'DECLINE' || action === 'EXPIRED' || action === 'CANCELLED') {
        const reason = action === 'DECLINE' ? 'FAILED' : action;
        await cancel(order, payment, reason, session);
      }
    } else if (order.orderStatus === 'CONFIRMED' && action === 'CANCELLED') {
      await cancel(order, payment, 'CANCELLED', session);
    }
    if (action === 'SUCCESS' && payment.provider === 'STRIPE' && paymentIntentId) {
      payment.paymentIntentId ??= paymentIntentId;
      if (order.orderStatus === 'CANCELLED' && payment.status !== 'REFUNDED') {
        payment.status = order.paymentStatus = 'REFUND_PENDING';
      }
    }
    if (order.isModified()) await order.save({ session });
    if (payment.isModified()) await payment.save({ session });
    return { order, payment, expiresAt: hold.expiresAt };
  });
  if (payment.status === 'REFUND_PENDING') {
    await retryRefund(payment);
    const current = await Order.findById(orderId);
    return checkoutResult(current, payment);
  }
  return checkoutResult(order, payment, expiresAt);
}

export async function demoConfirm(userId, { orderNumber, outcome }) {
  if (!env.DEMO_MODE || paymentMode !== 'DEMO_SIM') throw new ApiError(404, 'NOT_FOUND', 'Route not found.');
  const order = await Order.findOne({ userId, orderNumber, paymentMethod: 'DEMO_SIM' });
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Checkout not found.');
  return settle(order._id, outcome);
}

export async function openStripe(order, payment) {
  requireMethod('STRIPE');
  if (order.currency !== 'inr' || payment.currency !== 'inr') {
    throw new ApiError(409, 'CHECKOUT_CURRENCY', 'Please start a new checkout in rupees.');
  }
  const redirect = env.CLIENT_URL + '/orders/' + order.orderNumber;
  let checkout;
  try {
    checkout = await stripe.checkout.sessions.create({
      mode: 'payment', client_reference_id: order.orderNumber,
      metadata: { orderNumber: order.orderNumber },
      line_items: [{ quantity: 1, price_data: {
        currency: order.currency, unit_amount: order.totalCents,
        product_data: { name: 'Vento order ' + order.orderNumber },
      } }],
      success_url: redirect, cancel_url: redirect,
    }, { idempotencyKey: providerKey(payment, 'checkout') });
  } catch (error) {
    if (error.type === 'StripeInvalidRequestError') {
      await settle(order._id, 'DECLINE');
      throw new ApiError(409, 'CHECKOUT_REJECTED', 'Stripe rejected this checkout.');
    }
    throw new ApiError(503, 'PROVIDER_UNAVAILABLE', 'Retry checkout with the same idempotency key.');
  }
  const saved = await Payment.findOneAndUpdate({
    _id: payment._id, status: 'PENDING', providerSessionId: { $exists: false },
  }, { providerSessionId: checkout.id, checkoutUrl: checkout.url }, { returnDocument: 'after' });
  return saved ?? Payment.findById(payment._id);
}

export async function stripeEvent(raw, signature) {
  if (!stripe) throw new ApiError(404, 'NOT_FOUND', 'Route not found.');
  let event;
  try {
    event = stripe.webhooks.constructEvent(raw, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new ApiError(400, 'INVALID_SIGNATURE', 'Invalid webhook signature.');
  }
  const actions = new Map([
    ['checkout.session.completed', 'SUCCESS'], ['checkout.session.async_payment_succeeded', 'SUCCESS'],
    ['checkout.session.async_payment_failed', 'DECLINE'], ['checkout.session.expired', 'EXPIRED'],
  ]);
  const action = actions.get(event.type);
  if (!action || event.livemode !== false) return;
  const checkout = event.data.object;
  if (typeof checkout.id !== 'string' || checkout.livemode || checkout.mode !== 'payment') return;
  const payment = await Payment.findOne({ provider: 'STRIPE', providerSessionId: checkout.id });
  if (!payment || payment.amountCents !== checkout.amount_total || payment.currency !== checkout.currency) return;
  const intent = checkout.payment_intent?.id ?? checkout.payment_intent;
  if (action === 'SUCCESS' && (checkout.payment_status !== 'paid' || typeof intent !== 'string' || !intent)) return;
  await settle(payment.orderId, action, intent);
}
