import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';
import { runLazyCleanup } from '../jobs/cleanupReservations.js';
import { variantRupees } from './rupees.js';

export const pageSize = 12;

export async function categoryTree() {
  const categories = await Category.find().select('slug name parentId attributeTemplates')
    .sort({ name: 1 }).lean();
  const nodes = new Map(categories.map(item => [String(item._id), { ...item, children: [] }]));
  const roots = [];
  for (const node of nodes.values()) {
    if (!node.parentId) roots.push(node);
    else nodes.get(String(node.parentId))?.children.push(node);
  }
  return roots;
}

async function categoryIds(category) {
  const nodes = await Category.find().select('slug parentId').lean();
  const start = nodes.find(node => node.slug === category || String(node._id) === category);
  if (!start) return [];
  const children = new Map();
  for (const node of nodes) {
    const parent = String(node.parentId);
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(node);
  }
  const descendants = new Set([start]);
  for (const parent of descendants) {
    for (const child of children.get(String(parent._id)) ?? []) descendants.add(child);
  }
  return Array.from(descendants, node => node._id);
}

function exact(value) {
  return new RegExp('^' + value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
}

// Filter inside the join so price, options and available stock always describe one SKU.
function joinVariants({ attrs, minPrice, maxPrice, inStock }) {
  const match = { isActive: true };
  if (minPrice !== undefined || maxPrice !== undefined) {
    match.priceCents = {};
    if (minPrice !== undefined) match.priceCents.$gte = minPrice;
    if (maxPrice !== undefined) match.priceCents.$lte = maxPrice;
  }
  for (const [key, values] of Object.entries(attrs ?? {})) {
    match['attributes.' + key] = { $in: [values].flat().map(exact) };
  }

  const pipeline = [
    variantRupees,
    { $match: match },
    { $set: { availableQty: { $subtract: ['$stockQty', '$reservedQty'] } } },
  ];
  if (inStock !== undefined) {
    pipeline.push({ $match: { availableQty: inStock ? { $gt: 0 } : { $lte: 0 } } });
  }
  pipeline.push(
    { $sort: { priceCents: 1, sku: 1 } },
    { $project: {
      sku: 1, attributes: 1, priceCents: 1, compareAtCents: 1, images: 1,
      modelKey: 1, finishHex: 1, zoomImages: 1, spinFrames: 1, availableQty: 1,
      stockStatus: { $switch: {
        branches: [
          { case: { $lte: ['$availableQty', 0] }, then: 'OUT_OF_STOCK' },
          { case: { $lte: ['$availableQty', '$lowStockThreshold'] }, then: 'LOW_STOCK' },
        ],
        default: 'IN_STOCK',
      } },
    } },
  );
  return [
    { $lookup: {
      from: ProductVariant.collection.name, localField: '_id', foreignField: 'productId',
      pipeline, as: 'variants',
    } },
    { $match: { 'variants.0': { $exists: true } } },
    { $set: {
      minPriceCents: { $min: '$variants.priceCents' },
      maxPriceCents: { $max: '$variants.priceCents' },
      inStock: { $gt: [{ $max: '$variants.availableQty' }, 0] },
    } },
    { $unset: ['__v', 'isActive'] },
  ];
}

export async function listProducts(filters) {
  await runLazyCleanup();
  const { q, category, brand, page, sort } = filters;
  const match = { isActive: true };
  if (q) match.$text = { $search: q };
  if (category) match.categoryId = { $in: await categoryIds(category) };
  if (brand) match.brand = exact(brand);

  const ordering = {
    price_asc: { minPriceCents: 1 },
    price_desc: { minPriceCents: -1 },
    rating: { ratingAvg: -1, ratingCount: -1 },
    name: { title: 1 },
    newest: { createdAt: -1 },
    relevance: q ? { score: -1 } : { createdAt: -1 },
  };
  const sortBy = ordering[sort ?? (q ? 'relevance' : 'newest')];
  const [result] = await Product.aggregate([
    { $match: match },
    ...(q ? [{ $set: { score: { $meta: 'textScore' } } }] : []),
    ...joinVariants(filters),
    { $facet: {
      products: [
        { $sort: { ...sortBy, _id: 1 } },
        { $skip: (page - 1) * pageSize },
        { $limit: pageSize },
        { $unset: 'score' },
      ],
      count: [{ $count: 'total' }],
    } },
  ]);
  const total = result.count[0]?.total ?? 0;
  return { products: result.products, page, pageSize, total, totalPages: Math.ceil(total / pageSize) };
}

export async function findProduct(match) {
  await runLazyCleanup();
  const [product] = await Product.aggregate([
    { $match: { ...match, isActive: true } },
    ...joinVariants({}),
  ]);
  return product;
}
