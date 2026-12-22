import { Address } from '../models/Address.js';
import { ApiError } from '../middleware/errorHandler.js';
import { getCart, updateCart } from '../services/cartService.js';
import { checkout, validateCoupon } from '../services/checkoutService.js';
import { demoConfirm, stripeEvent } from '../services/paymentAdapter.js';
import { transaction } from '../services/stockService.js';

function ok(res, data) {
  res.set('Cache-Control', 'no-store').json({ ok: true, data });
}

export async function readCart(req, res) {
  ok(res, await getCart(req.user._id));
}

export async function writeCart(req, res) {
  const { items = [], mergeKey } = res.locals.input;
  ok(res, await updateCart(req.user._id, items, mergeKey));
}

export async function addresses(req, res) {
  const addresses = await Address.find({ userId: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  ok(res, { addresses });
}

function missingAddress() {
  return new ApiError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
}

export async function saveAddress(req, res) {
  const userId = req.user._id;
  const { input, id } = res.locals;
  const address = await transaction(async session => {
    const address = id ? await Address.findOne({ _id: id, userId }).session(session) : new Address({ userId });
    if (!address) throw missingAddress();
    if (input.isDefault) {
      await Address.updateMany({ userId, _id: { $ne: address._id }, isDefault: true },
        { isDefault: false }, { session });
    }
    return address.set(input).save({ session });
  });
  ok(res, { address });
}

export async function removeAddress(req, res) {
  const result = await Address.deleteOne({ _id: res.locals.id, userId: req.user._id });
  if (!result.deletedCount) throw missingAddress();
  ok(res, { deleted: true });
}

export async function coupon(req, res) {
  ok(res, await validateCoupon(req.user._id, res.locals.input.code));
}

export async function session(req, res) {
  ok(res, await checkout(req.user._id, res.locals.key, res.locals.input));
}

export async function confirm(req, res) {
  ok(res, await demoConfirm(req.user._id, res.locals.input));
}

export async function webhook(req, res) {
  await stripeEvent(req.body, req.get('stripe-signature'));
  res.json({ received: true });
}
