import { Types } from 'mongoose';
import { ApiError } from '../middleware/errorHandler.js';
import { Review } from '../models/Review.js';
import { categoryTree, findProduct, listProducts, pageSize } from '../services/catalogService.js';

export async function categories(req, res) {
  res.json({ ok: true, data: { categories: await categoryTree() } });
}

export async function products(req, res) {
  res.json({ ok: true, data: await listProducts(res.locals.query) });
}

async function requireProduct(match) {
  const item = await findProduct(match);
  if (!item) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  return item;
}

export async function productDetail(req, res) {
  const product = await requireProduct({ slug: res.locals.params.slug });
  res.json({ ok: true, data: { product } });
}

export async function productReviews(req, res) {
  const product = await requireProduct({ _id: new Types.ObjectId(res.locals.params.id) });
  const { page } = res.locals.query;
  const filter = { productId: product._id, isVerifiedPurchase: true };
  const [reviews, total] = await Promise.all([
    Review.find(filter).select('title body rating createdAt isVerifiedPurchase')
      .sort({ createdAt: -1, _id: -1 }).skip((page - 1) * pageSize).limit(pageSize).lean(),
    Review.countDocuments(filter),
  ]);
  res.json({ ok: true, data: { reviews, page, pageSize, total, totalPages: Math.ceil(total / pageSize) } });
}
