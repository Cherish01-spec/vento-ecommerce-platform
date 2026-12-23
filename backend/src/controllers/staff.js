import { inRupees, variantRupees } from '../services/rupees.js';
import { Types } from 'mongoose';
import { ApiError } from '../middleware/errorHandler.js';
import { Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';
import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';
import { addOrderMedia } from '../services/orderMedia.js';
import { applyTrackingTransition, withSynthesizedTracking } from '../services/routeNetwork.js';
import { transaction } from '../services/stockService.js';

const pageSize = 20;

function ok(res, data) {
  res.set('Cache-Control', 'no-store').json({ ok: true, data });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listInventory(req, res) {
  const { lowStockOnly, q, page } = res.locals.query;
  const pipeline = [
    {
      $lookup: {
        from: Product.collection.name,
        localField: 'productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $set: {
        availableQty: { $subtract: ['$stockQty', '$reservedQty'] },
        productTitle: '$product.title',
        productSlug: '$product.slug',
        brand: '$product.brand',
        productActive: '$product.isActive',
      },
    },
    {
      $set: {
        stockStatus: {
          $switch: {
            branches: [
              { case: { $lte: ['$availableQty', 0] }, then: 'OUT_OF_STOCK' },
              { case: { $lte: ['$availableQty', '$lowStockThreshold'] }, then: 'LOW_STOCK' },
            ],
            default: 'IN_STOCK',
          },
        },
      },
    },
  ];

  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    pipeline.push({
      $match: {
        $or: [{ sku: pattern }, { productTitle: pattern }, { brand: pattern }],
      },
    });
  }

  if (lowStockOnly) {
    pipeline.push({
      $match: { $expr: { $lte: ['$availableQty', '$lowStockThreshold'] } },
    });
  }

  pipeline.push(
    variantRupees,
    { $project: { product: 0, attributeKey: 0, __v: 0 } },
    {
      $facet: {
        items: [
          { $sort: { availableQty: 1, sku: 1, _id: 1 } },
          { $skip: (page - 1) * pageSize },
          { $limit: pageSize },
        ],
        count: [{ $count: 'total' }],
      },
    },
  );

  const [result] = await ProductVariant.aggregate(pipeline);
  const total = result.count[0]?.total ?? 0;
  ok(res, { items: result.items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
}

export async function updateVariantStock(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const { stockQty, lowStockThreshold } = res.locals.body;

  const existing = await ProductVariant.findById(id).select('reservedQty').lean();
  if (!existing) throw new ApiError(404, 'VARIANT_NOT_FOUND', 'Variant not found.');

  const updated = await ProductVariant.findOneAndUpdate(
    { _id: id, reservedQty: { $lte: stockQty } },
    {
      $set: {
        stockQty,
        ...(lowStockThreshold !== undefined && { lowStockThreshold }),
      },
    },
    { returnDocument: 'after' },
  ).lean();

  if (!updated) {
    throw new ApiError(
      409,
      'INSUFFICIENT_UNRESERVED_STOCK',
      'Cannot reduce stock below reserved quantity.',
    );
  }

  ok(res, { variant: inRupees(updated) });
}

export async function listStaffOrders(req, res) {
  const { status, q, page } = res.locals.query;
  const filter = {
    ...(status && { orderStatus: status }),
    ...(q && { orderNumber: new RegExp(escapeRegex(q), 'i') }),
  };

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('userId', 'name email')
      .select('-__v -cartVersion')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Order.countDocuments(filter),
  ]);

  await addOrderMedia(orders);
  ok(res, {
    orders: orders.map(o => withSynthesizedTracking(inRupees(o))),
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
  });
}

export async function updateOrderStatus(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const {
    orderStatus: nextStatus,
    hubCode,
    location,
    city,
    state,
    facilityType,
    title,
    note,
    outForDelivery,
  } = res.locals.body;
  const expectedPrev = nextStatus === 'SHIPPED' ? 'CONFIRMED' : 'SHIPPED';
  const hasHubScanDetails = Boolean(hubCode || location || city || state || facilityType || title || note || outForDelivery !== undefined);

  const order = await transaction(async session => {
    const existing = await Order.findById(id).session(session);
    if (!existing) throw new ApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    const isIntermediateShippedScan = existing.orderStatus === 'SHIPPED' && nextStatus === 'SHIPPED' && hasHubScanDetails;
    if (existing.orderStatus !== expectedPrev && !isIntermediateShippedScan) {
      throw new ApiError(
        409,
        'INVALID_ORDER_TRANSITION',
        `Cannot transition order from ${existing.orderStatus} to ${nextStatus}.`,
      );
    }

    existing.tracking = applyTrackingTransition(existing, nextStatus, {
      hubCode,
      location,
      city,
      state,
      facilityType,
      title,
      note,
      outForDelivery,
    });
    existing.markModified('tracking');
    existing.orderStatus = nextStatus;
    if (nextStatus === 'DELIVERED' && existing.paymentMethod === 'COD' && existing.paymentStatus === 'DUE') {
      existing.paymentStatus = 'PAID';
      await Payment.updateOne(
        { orderId: existing._id, status: 'DUE' },
        { $set: { status: 'PAID' } },
        { session },
      );
    }

    await existing.save({ session });
    return existing.toObject();
  });

  ok(res, { order: withSynthesizedTracking(inRupees(order)) });
}

export async function updateProductCopy(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const { title, description, variantImages } = res.locals.body;

  const result = await transaction(async session => {
    const product = await Product.findById(id).session(session);
    if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

    if (title !== undefined) product.title = title;
    if (description !== undefined) product.description = description;
    if (product.isModified()) await product.save({ session });

    if (variantImages?.length) {
      for (const { variantId, images } of variantImages) {
        const updated = await ProductVariant.findOneAndUpdate(
          { _id: new Types.ObjectId(variantId), productId: product._id },
          { $set: { images } },
          { session, returnDocument: 'after' },
        );
        if (!updated) {
          throw new ApiError(
            404,
            'VARIANT_NOT_FOUND',
            `Variant ${variantId} does not belong to this product.`,
          );
        }
      }
    }

    const variants = await ProductVariant.find({ productId: product._id })
      .sort({ priceCents: 1, sku: 1 }).session(session).lean();

    return { product: product.toObject(), variants: variants.map(inRupees).sort((a, b) => a.priceCents - b.priceCents) };
  });

  ok(res, result);
}
