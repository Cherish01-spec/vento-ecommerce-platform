import { inRupees, rupeeFields, paiseExpression, variantRupees } from '../services/rupees.js';
import { Types } from 'mongoose';
import { ApiError } from '../middleware/errorHandler.js';
import { Cart } from '../models/Cart.js';
import { Category } from '../models/Category.js';
import { Coupon } from '../models/Coupon.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';
import { Review } from '../models/Review.js';
import { StockReservation } from '../models/StockReservation.js';
import { User } from '../models/User.js';
import { Wishlist } from '../models/Wishlist.js';
import { transaction } from '../services/stockService.js';

const pageSize = 20;

function ok(res, data) {
  res.set('Cache-Control', 'no-store').json({ ok: true, data });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/* ---------- Categories ---------- */

export async function listCategories(req, res) {
  const [categories, counts] = await Promise.all([
    Category.find().select('-__v').sort({ name: 1 }).lean(),
    Product.aggregate([{ $group: { _id: '$categoryId', count: { $sum: 1 } } }]),
  ]);
  const countMap = new Map(counts.map(c => [String(c._id), c.count]));
  const items = categories.map(cat => ({ ...cat, productCount: countMap.get(String(cat._id)) ?? 0 }));
  ok(res, { categories: items });
}

export async function getCategory(req, res) {
  const category = await Category.findById(res.locals.params.id).select('-__v').lean();
  if (!category) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  ok(res, { category });
}

export async function createCategory(req, res) {
  const category = await Category.create(res.locals.body);
  ok(res, { category: category.toObject() });
}

export async function updateCategory(req, res) {
  const category = await Category.findById(res.locals.params.id);
  if (!category) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  category.set(res.locals.body);
  await category.save();
  ok(res, { category: category.toObject() });
}

export async function deleteCategory(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const category = await Category.findById(id).select('_id').lean();
  if (!category) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');

  const [hasProducts, hasChildren] = await Promise.all([
    Product.exists({ categoryId: id }),
    Category.exists({ parentId: id }),
  ]);
  if (hasProducts || hasChildren) {
    throw new ApiError(
      409,
      'CATEGORY_NOT_EMPTY',
      'Cannot delete a category that contains products or subcategories.',
    );
  }

  await Category.deleteOne({ _id: id });
  ok(res, { deleted: true });
}

/* ---------- Products ---------- */

export async function listAdminProducts(req, res) {
  const { q, categoryId, isActive, page } = res.locals.query;
  const match = {
    ...(categoryId && { categoryId: new Types.ObjectId(categoryId) }),
    ...(isActive !== undefined && { isActive }),
  };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    match.$or = [{ title: pattern }, { slug: pattern }, { brand: pattern }];
  }

  const [result] = await Product.aggregate([
    { $match: match },
    {
      $lookup: {
        from: Category.collection.name,
        localField: 'categoryId',
        foreignField: '_id',
        as: 'category',
      },
    },
    {
      $lookup: {
        from: ProductVariant.collection.name,
        pipeline: [variantRupees],
        localField: '_id',
        foreignField: 'productId',
        as: 'variants',
      },
    },
    {
      $set: {
        categoryName: { $ifNull: [{ $arrayElemAt: ['$category.name', 0] }, null] },
        variantCount: { $size: '$variants' },
        minPriceCents: { $ifNull: [{ $min: '$variants.priceCents' }, 0] },
        totalStockQty: { $sum: '$variants.stockQty' },
      },
    },
    { $project: { category: 0, variants: 0, __v: 0 } },
    {
      $facet: {
        products: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $skip: (page - 1) * pageSize },
          { $limit: pageSize },
        ],
        count: [{ $count: 'total' }],
      },
    },
  ]);

  const total = result.count[0]?.total ?? 0;
  ok(res, { products: result.products, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
}

export async function getAdminProduct(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const [product, variants] = await Promise.all([
    Product.findById(id).select('-__v').lean(),
    ProductVariant.find({ productId: id }).select('-__v').sort({ priceCents: 1, sku: 1 }).lean(),
  ]);
  if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  ok(res, { product, variants: variants.map(inRupees).sort((a, b) => a.priceCents - b.priceCents) });
}

export async function createProduct(req, res) {
  const { categoryId } = res.locals.body;
  const categoryExists = await Category.exists({ _id: new Types.ObjectId(categoryId) });
  if (!categoryExists) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  const product = await Product.create(res.locals.body);
  ok(res, { product: product.toObject() });
}

export async function updateProduct(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const body = res.locals.body;
  if (body.categoryId) {
    const categoryExists = await Category.exists({ _id: new Types.ObjectId(body.categoryId) });
    if (!categoryExists) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  }
  const product = await Product.findById(id);
  if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  product.set(body);
  await product.save();
  ok(res, { product: product.toObject() });
}

export async function deleteProduct(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const product = await Product.findById(id);
  if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

  const variants = await ProductVariant.find({ productId: id }).select('_id').lean();
  const variantIds = variants.map(v => v._id);

  const [inOrders, inReviews, inHolds] = await Promise.all([
    Order.exists({ 'items.productId': id }),
    Review.exists({ productId: id }),
    variantIds.length ? StockReservation.exists({ 'items.variantId': { $in: variantIds } }) : null,
  ]);

  if (inOrders || inReviews || inHolds) {
    await transaction(async session => {
      await Product.updateOne({ _id: id }, { $set: { isActive: false } }, { session });
      await ProductVariant.updateMany({ productId: id }, { $set: { isActive: false } }, { session });
    });
    const retiredProduct = await Product.findById(id).select('-__v').lean();
    ok(res, { retired: true, deleted: false, product: retiredProduct });
    return;
  }

  await transaction(async session => {
    await ProductVariant.deleteMany({ productId: id }, { session });
    await Product.deleteOne({ _id: id }, { session });
    await Wishlist.updateMany({}, { $pull: { productIds: id } }, { session });
    if (variantIds.length) {
      await Cart.updateMany({}, { $pull: { items: { variantId: { $in: variantIds } } } }, { session });
    }
  });

  ok(res, { deleted: true, retired: false });
}

/* ---------- Variants ---------- */

export async function listAdminVariants(req, res) {
  const { productId, q, page } = res.locals.query;
  const match = {
    ...(productId && { productId: new Types.ObjectId(productId) }),
    ...(q && { sku: new RegExp(escapeRegex(q), 'i') }),
  };

  const [variants, total] = await Promise.all([
    ProductVariant.find(match)
      .populate('productId', 'title slug brand')
      .select('-__v')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    ProductVariant.countDocuments(match),
  ]);

  ok(res, { variants: variants.map(inRupees), page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
}

export async function getAdminVariant(req, res) {
  const variant = await ProductVariant.findById(res.locals.params.id).select('-__v').lean();
  if (!variant) throw new ApiError(404, 'VARIANT_NOT_FOUND', 'Variant not found.');
  ok(res, { variant: inRupees(variant) });
}

export async function createVariant(req, res) {
  const productExists = await Product.exists({ _id: new Types.ObjectId(res.locals.body.productId) });
  if (!productExists) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  const variant = await ProductVariant.create(res.locals.body);
  ok(res, { variant: variant.toObject() });
}

export async function updateVariant(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const body = res.locals.body;
  const variant = await ProductVariant.findById(id);
  if (!variant) throw new ApiError(404, 'VARIANT_NOT_FOUND', 'Variant not found.');

  variant.set(rupeeFields(variant));
  if (body.stockQty !== undefined && body.stockQty < variant.reservedQty) {
    throw new ApiError(
      409,
      'INSUFFICIENT_UNRESERVED_STOCK',
      'Cannot reduce stock below reserved quantity.',
    );
  }

  for (const [key, value] of Object.entries(body)) {
    if (value === null && key === 'compareAtCents') {
      variant.set('compareAtCents', undefined);
    } else {
      variant.set(key, value);
    }
  }
  await variant.save();
  ok(res, { variant: variant.toObject() });
}

export async function deleteVariant(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const variant = await ProductVariant.findById(id);
  if (!variant) throw new ApiError(404, 'VARIANT_NOT_FOUND', 'Variant not found.');

  const [inOrders, inHolds] = await Promise.all([
    Order.exists({ 'items.variantId': id }),
    StockReservation.exists({ 'items.variantId': id }),
  ]);

  if (inOrders || inHolds) {
    variant.isActive = false;
    await variant.save();
    ok(res, { retired: true, deleted: false, variant: inRupees(variant.toObject()) });
    return;
  }

  await transaction(async session => {
    await ProductVariant.deleteOne({ _id: id }, { session });
    await Cart.updateMany({}, { $pull: { items: { variantId: id } } }, { session });
  });
  ok(res, { deleted: true, retired: false });
}

/* ---------- Coupons ---------- */

export async function listCoupons(req, res) {
  const coupons = await Coupon.find().select('-__v').sort({ createdAt: -1, _id: -1 }).lean();
  ok(res, { coupons: coupons.map(inRupees) });
}

export async function getCoupon(req, res) {
  const coupon = await Coupon.findById(res.locals.params.id).select('-__v').lean();
  if (!coupon) throw new ApiError(404, 'COUPON_NOT_FOUND', 'Coupon not found.');
  ok(res, { coupon: inRupees(coupon) });
}

export async function createCoupon(req, res) {
  const coupon = await Coupon.create(res.locals.body);
  ok(res, { coupon: coupon.toObject() });
}

export async function updateCoupon(req, res) {
  const coupon = await Coupon.findById(res.locals.params.id);
  if (!coupon) throw new ApiError(404, 'COUPON_NOT_FOUND', 'Coupon not found.');

  coupon.set(rupeeFields(coupon));
  const nullableFields = new Set(['maxDiscountCents', 'maxUses', 'perUserLimit', 'expiresAt', 'percent', 'valueCents']);
  for (const [key, value] of Object.entries(res.locals.body)) {
    if (value === null && nullableFields.has(key)) {
      coupon.set(key, undefined);
    } else {
      coupon.set(key, value);
    }
  }
  await coupon.save();
  ok(res, { coupon: coupon.toObject() });
}

export async function deleteCoupon(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const coupon = await Coupon.findById(id);
  if (!coupon) throw new ApiError(404, 'COUPON_NOT_FOUND', 'Coupon not found.');

  const usedInOrders = coupon.usedCount > 0 || await Order.exists({ couponCode: coupon.code });
  if (usedInOrders) {
    coupon.isActive = false;
    await coupon.save();
    ok(res, { retired: true, deleted: false, coupon: inRupees(coupon.toObject()) });
    return;
  }

  await Coupon.deleteOne({ _id: id });
  ok(res, { deleted: true, retired: false });
}

/* ---------- Users ---------- */

export async function listUsers(req, res) {
  const { role, isActive, q, page } = res.locals.query;
  const filter = {
    ...(role && { role }),
    ...(isActive !== undefined && { isActive }),
  };
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-passwordHash -__v')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    User.countDocuments(filter),
  ]);

  ok(res, { users, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
}

export async function updateUser(req, res) {
  const id = new Types.ObjectId(res.locals.params.id);
  const { role, isActive } = res.locals.body;

  if (String(req.user._id) === String(id)) {
    if ((role !== undefined && role !== 'ADMIN') || isActive === false) {
      throw new ApiError(409, 'SELF_MODIFICATION_FORBIDDEN', 'Cannot demote or deactivate your own admin account.');
    }
  }

  const user = await User.findById(id).select('-passwordHash -__v');
  if (!user) throw new ApiError(404, 'USER_NOT_FOUND', 'User not found.');

  let revoke = false;
  if (role !== undefined && role !== user.role) {
    user.role = role;
    revoke = true;
  }
  if (isActive !== undefined && isActive !== user.isActive) {
    user.isActive = isActive;
    revoke = true;
  }
  if (revoke) {
    user.authVersion = (user.authVersion ?? 0) + 1;
  }
  await user.save();

  ok(res, { user: user.toObject() });
}

/* ---------- Analytics ---------- */

export async function getAnalytics(req, res) {
  const { days } = res.locals.query;
  const since = new Date(Date.now() - days * 86_400_000);
  const settledMatch = { orderStatus: { $ne: 'CANCELLED' }, paymentStatus: 'PAID' };

  const [summaryAgg, trendAgg, statusAgg, topCategoriesAgg, activeProducts, lowStockVariants] = await Promise.all([
    Order.aggregate([
      { $match: settledMatch },
      {
        $group: {
          _id: null,
          totalRevenueCents: { $sum: paiseExpression('$totalCents') },
          settledOrders: { $sum: 1 },
        },
      },
    ]),
    Order.aggregate([
      { $match: { ...settledMatch, createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenueCents: { $sum: paiseExpression('$totalCents') },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', revenueCents: 1, orders: 1 } },
    ]),
    Order.aggregate([
      {
        $group: {
          _id: '$orderStatus',
          count: { $sum: 1 },
          totalCents: { $sum: paiseExpression('$totalCents') },
        },
      },
      { $sort: { count: -1 } },
      { $project: { _id: 0, status: '$_id', count: 1, totalCents: 1 } },
    ]),
    Order.aggregate([
      { $match: settledMatch },
      { $unwind: '$items' },
      {
        $lookup: {
          from: Product.collection.name,
          localField: 'items.productId',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $lookup: {
          from: Category.collection.name,
          localField: 'product.categoryId',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: '$category' },
      {
        $group: {
          _id: '$category._id',
          name: { $first: '$category.name' },
          slug: { $first: '$category.slug' },
          revenueCents: { $sum: { $multiply: ['$items.quantity', paiseExpression('$items.unitPriceCents')] } },
          unitsSold: { $sum: '$items.quantity' },
          orderIds: { $addToSet: '$_id' },
        },
      },
      {
        $project: {
          _id: 0,
          categoryId: '$_id',
          name: 1,
          slug: 1,
          revenueCents: 1,
          unitsSold: 1,
          orderCount: { $size: '$orderIds' },
        },
      },
      { $sort: { revenueCents: -1, unitsSold: -1 } },
      { $limit: 10 },
    ]),
    Product.countDocuments({ isActive: true }),
    ProductVariant.countDocuments({
      isActive: true,
      $expr: { $lte: [{ $subtract: ['$stockQty', '$reservedQty'] }, '$lowStockThreshold'] },
    }),
  ]);

  const totalOrders = statusAgg.reduce((sum, row) => sum + row.count, 0);
  const totalRevenueCents = summaryAgg[0]?.totalRevenueCents ?? 0;
  const settledOrders = summaryAgg[0]?.settledOrders ?? 0;
  const avgOrderValueCents = settledOrders > 0 ? Math.floor(totalRevenueCents / settledOrders) : 0;

  ok(res, {
    summary: {
      totalRevenueCents,
      settledOrders,
      totalOrders,
      avgOrderValueCents,
      activeProducts,
      lowStockVariants,
    },
    revenueTrend: trendAgg,
    ordersByStatus: statusAgg,
    topCategories: topCategoriesAgg,
  });
}
