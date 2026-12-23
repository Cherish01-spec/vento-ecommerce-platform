import { addOrderMedia } from '../services/orderMedia.js';
import { inRupees, variantRupees } from '../services/rupees.js';
import { Types } from 'mongoose';
import { ApiError } from '../middleware/errorHandler.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';
import { Review } from '../models/Review.js';
import { StockReservation } from '../models/StockReservation.js';
import { User, roles } from '../models/User.js';
import { Wishlist } from '../models/Wishlist.js';
import { settle } from '../services/paymentAdapter.js';
import { withSynthesizedTracking } from '../services/routeNetwork.js';
import { transaction } from '../services/stockService.js';

const pageSize = 12;

function ok(res, data) {
  res.set('Cache-Control', 'no-store').json({ ok: true, data });
}

export async function listOrders(req, res) {
  const { page, status } = res.locals.query;
  const filter = { userId: req.user._id, ...(status && { orderStatus: status }) };
  const [orders, total] = await Promise.all([
    Order.find(filter).select('-__v -cartVersion')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize).limit(pageSize).lean(),
    Order.countDocuments(filter),
  ]);
  await addOrderMedia(orders);
  ok(res, { orders: orders.map(o => withSynthesizedTracking(inRupees(o))), page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
}

export async function getOrder(req, res) {
  const order = await Order.findOne({
    userId: req.user._id,
    orderNumber: res.locals.params.orderNumber,
  }).select('-__v -cartVersion').lean();
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  const [hold] = await Promise.all([
    order.orderStatus === 'PENDING_PAYMENT'
      ? StockReservation.findOne({ checkoutId: order._id }).select('expiresAt').lean() : null,
    addOrderMedia([order]),
  ]);
  if (hold) order.expiresAt = hold.expiresAt;
  ok(res, { order: withSynthesizedTracking(inRupees(order)) });
}

export async function cancelOrder(req, res) {
  const order = await Order.findOne({
    userId: req.user._id,
    orderNumber: res.locals.params.orderNumber,
  });
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  if (['SHIPPED', 'DELIVERED'].includes(order.orderStatus)) {
    throw new ApiError(409, 'ORDER_NOT_CANCELLABLE', 'Orders cannot be cancelled after shipment.');
  }
  if (order.orderStatus !== 'CANCELLED') {
    await settle(order._id, 'CANCELLED');
  }
  const updated = await Order.findById(order._id).select('-__v -cartVersion').lean();
  await addOrderMedia([updated]);
  ok(res, { order: withSynthesizedTracking(inRupees(updated)) });
}

export async function downloadInvoice(req, res) {
  const isStaff = roles.indexOf(req.user.role) >= roles.indexOf('STAFF');
  const query = {
    orderNumber: res.locals.params.orderNumber,
    ...(!isStaff && { userId: req.user._id }),
  };
  const order = await Order.findOne(query).lean();
  if (!order) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  const customer = String(order.userId) === String(req.user._id)
    ? req.user
    : await User.findById(order.userId).select('name email').lean();
  const { streamOrderInvoice } = await import('../services/invoicePdf.js');
  streamOrderInvoice(res, order, customer);
}

async function hydrateWishlist(wishlistDoc) {
  const rawIds = (wishlistDoc?.productIds ?? []).map(id => new Types.ObjectId(id));
  if (!rawIds.length) return { productIds: [], products: [] };
  const products = await Product.aggregate([
    { $match: { _id: { $in: rawIds }, isActive: true } },
    {
      $lookup: {
        from: ProductVariant.collection.name,
        localField: '_id',
        foreignField: 'productId',
        pipeline: [
          { $match: { isActive: true } },
          variantRupees,
          { $set: { availableQty: { $subtract: ['$stockQty', '$reservedQty'] } } },
          { $sort: { priceCents: 1, sku: 1 } },
          {
            $project: {
              sku: 1, attributes: 1, priceCents: 1, compareAtCents: 1, images: 1, availableQty: 1,
            },
          },
        ],
        as: 'variants',
      },
    },
    { $match: { 'variants.0': { $exists: true } } },
    {
      $set: {
        minPriceCents: { $min: '$variants.priceCents' },
        maxPriceCents: { $max: '$variants.priceCents' },
        inStock: { $gt: [{ $max: '$variants.availableQty' }, 0] },
      },
    },
    { $unset: ['__v', 'isActive'] },
  ]);
  const byId = new Map(products.map(p => [String(p._id), p]));
  const ordered = rawIds.map(id => byId.get(String(id))).filter(Boolean);
  return {
    productIds: ordered.map(p => String(p._id)),
    products: ordered,
  };
}

export async function getWishlist(req, res) {
  const doc = await Wishlist.findOne({ userId: req.user._id }).lean();
  ok(res, await hydrateWishlist(doc));
}

export async function addToWishlist(req, res) {
  const productId = new Types.ObjectId(res.locals.body.productId);
  const exists = await Product.exists({ _id: productId, isActive: true });
  if (!exists) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  const doc = await Wishlist.findOneAndUpdate(
    { userId: req.user._id },
    { $addToSet: { productIds: productId } },
    { upsert: true, returnDocument: 'after' },
  ).lean();
  ok(res, await hydrateWishlist(doc));
}

export async function removeFromWishlist(req, res) {
  const productId = new Types.ObjectId(res.locals.params.productId);
  const doc = await Wishlist.findOneAndUpdate(
    { userId: req.user._id },
    { $pull: { productIds: productId } },
    { returnDocument: 'after' },
  ).lean();
  ok(res, await hydrateWishlist(doc));
}

function formatVariantSummary(attributes) {
  if (!attributes || typeof attributes !== 'object') return '';
  const entries = Object.entries(attributes).filter(([, v]) => v != null && String(v).trim() !== '');
  if (!entries.length) return '';
  return entries
    .map(([k, v]) => `${k[0].toUpperCase() + k.slice(1).replaceAll(/[_-]/g, ' ')} ${v}`)
    .join(' • ');
}

export async function createReview(req, res) {
  const productId = new Types.ObjectId(res.locals.params.id);
  const { rating, title, body } = res.locals.body;

  const product = await Product.findOne({ _id: productId, isActive: true }).select('_id').lean();
  if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

  const deliveredOrder = await Order.findOne({
    userId: req.user._id,
    orderStatus: 'DELIVERED',
    'items.productId': product._id,
  }).sort({ createdAt: -1 }).select('_id items shippingAddressSnapshot').lean();

  if (!deliveredOrder) {
    throw new ApiError(
      403,
      'VERIFIED_PURCHASE_REQUIRED',
      'Only customers with a delivered order for this product can submit a review.',
    );
  }

  const orderedItem = (deliveredOrder.items ?? []).find(i => String(i.productId) === String(product._id));
  const variantLabel = formatVariantSummary(orderedItem?.attributes);
  const addr = deliveredOrder.shippingAddressSnapshot;
  const authorLocation = [addr?.city, addr?.state].filter(Boolean).join(', ');

  let result;
  try {
    result = await transaction(async session => {
      const [review] = await Review.create([{
        userId: req.user._id,
        productId: product._id,
        orderId: deliveredOrder._id,
        authorName: req.user.name,
        authorLocation,
        variantLabel,
        rating,
        title,
        body,
        helpfulCount: 0,
        notHelpfulCount: 0,
        isVerifiedPurchase: true,
      }], { session });

      const [stats] = await Review.aggregate([
        { $match: { productId: product._id, isVerifiedPurchase: true } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]).session(session);

      const ratingAvg = stats ? Math.round(stats.avg * 100) / 100 : rating;
      const ratingCount = stats?.count ?? 1;
      await Product.updateOne({ _id: product._id }, { ratingAvg, ratingCount }, { session });

      const cleanReview = review.toObject();
      delete cleanReview.voters;
      return { review: cleanReview, ratingAvg, ratingCount };
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(409, 'REVIEW_EXISTS', 'You have already reviewed this product.');
    }
    throw error;
  }

  ok(res, result);
}
