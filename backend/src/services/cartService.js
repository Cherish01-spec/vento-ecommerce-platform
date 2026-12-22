import { Cart } from '../models/Cart.js';
import { ProductVariant } from '../models/ProductVariant.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../middleware/errorHandler.js';
import { transaction } from './stockService.js';
import { inRupees } from './rupees.js';

function combine(items) {
  const counts = new Map();
  for (const item of items) {
    const id = String(item.variantId);
    const quantity = (counts.get(id) ?? 0) + item.quantity;
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new ApiError(400, 'INVALID_QUANTITY', 'Invalid quantity.');
    }
    counts.set(id, quantity);
  }
  if (counts.size > 100) throw new ApiError(400, 'CART_LIMIT', 'Use at most 100 distinct items.');
  return Array.from(counts, ([variantId, quantity]) => ({ variantId, quantity }));
}

export async function priceCart(cart, session, strict = true) {
  const lines = cart?.items ?? [];
  if (!lines.length) return { items: [], subtotalCents: 0 };
  const variants = await ProductVariant.find({
    _id: { $in: lines.map(i => i.variantId) }, isActive: true,
  }).session(session).lean();
  const products = await Product.find({
    _id: { $in: variants.map(v => v.productId) }, isActive: true,
  }).session(session).lean();
  const byId = new Map(variants.map(v => [String(v._id), inRupees(v)]));
  const titles = new Map(products.map(p => [String(p._id), p.title]));
  let subtotalCents = 0;
  const items = lines.map(({ variantId, quantity }) => {
    const v = byId.get(String(variantId));
    const title = v && titles.get(String(v.productId));
    if (!title) {
      if (strict) throw new ApiError(409, 'ITEM_UNAVAILABLE', 'Remove unavailable items.', { variantId });
      return { variantId, quantity, unavailable: true, availableQty: 0 };
    }
    subtotalCents += quantity * v.priceCents;
    if (!Number.isSafeInteger(subtotalCents) || !Number.isSafeInteger(v.priceCents) || v.priceCents <= 0) {
      throw new ApiError(400, 'INVALID_AMOUNT', 'Cart value is outside the supported range.');
    }
    return {
      productId: v.productId, variantId, title, sku: v.sku, attributes: v.attributes,
      unitPriceCents: v.priceCents, quantity, image: v.images[0], availableQty: v.stockQty - v.reservedQty,
    };
  });
  return { items, subtotalCents };
}

export async function getCart(userId) {
  return priceCart(await Cart.findOne({ userId }).lean(), null, false);
}

export async function updateCart(userId, items, mergeKey) {
  // Establish the unique owner row before competing transactions read its version.
  await Cart.updateOne({ userId }, { $setOnInsert: { userId } }, { upsert: true, timestamps: false });
  return transaction(async session => {
    const cart = await Cart.findOne({ userId }).session(session);
    if (mergeKey && cart.mergeKeys.includes(mergeKey)) return priceCart(cart, session, false);
    cart.items = combine(mergeKey ? [...cart.items, ...items] : items);
    if (mergeKey) cart.mergeKeys.push(mergeKey);
    const priced = await priceCart(cart, session);
    await cart.save({ session });
    return priced;
  });
}
