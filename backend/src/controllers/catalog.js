import { Types } from 'mongoose';
import { ApiError } from '../middleware/errorHandler.js';
import { Coupon } from '../models/Coupon.js';
import { Product } from '../models/Product.js';
import { Review } from '../models/Review.js';
import { categoryTree, findProduct, listProducts, pageSize } from '../services/catalogService.js';
import { estimateDelivery, resolveLocationQuery } from '../services/deliveryService.js';
import { inRupees } from '../services/rupees.js';

const publicProducts = 'public, s-maxage=60, stale-while-revalidate=300';

export async function categories(req, res) {
  const categories = await categoryTree();
  res.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
    .json({ ok: true, data: { categories } });
}

export async function products(req, res) {
  const data = await listProducts(res.locals.query);
  res.set('Cache-Control', publicProducts).json({ ok: true, data });
}

async function requireProduct(match, options) {
  const item = await findProduct(match, options);
  if (!item) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  return item;
}

export async function productDetail(req, res) {
  const now = new Date();
  const [{ counts, ...product }, rawCoupons] = await Promise.all([
    requireProduct({ slug: res.locals.params.slug }, { ratings: true }),
    Coupon.find({
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }],
    }).select('code type percent valueCents minSubtotalCents maxDiscountCents maxUses usedCount perUserLimit currency')
      .sort({ createdAt: -1 }).lean(),
  ]);

  const offers = rawCoupons
    .filter(c => c.maxUses == null || c.usedCount < c.maxUses)
    .map(c => {
      const normalized = inRupees(c);
      return {
        code: normalized.code,
        type: normalized.type,
        ...(normalized.percent != null && { percent: normalized.percent }),
        ...(normalized.valueCents != null && { valueCents: normalized.valueCents }),
        minSubtotalCents: normalized.minSubtotalCents ?? 0,
        ...(normalized.maxDiscountCents != null && { maxDiscountCents: normalized.maxDiscountCents }),
        ...(normalized.perUserLimit != null && { perUserLimit: normalized.perUserLimit }),
      };
    });

  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const row of counts) {
    if (breakdown[row._id] !== undefined) breakdown[row._id] = row.count;
  }

  res.set('Cache-Control', publicProducts).json({
    ok: true,
    data: {
      product,
      offers,
      ratingSummary: {
        ratingAvg: product.ratingAvg ?? 0,
        ratingCount: product.ratingCount ?? 0,
        breakdown,
      },
    },
  });
}

export async function productDelivery(req, res) {
  const product = await requireProduct({ slug: res.locals.params.slug });
  const estimate = estimateDelivery({ product, postalCode: res.locals.query.postalCode });
  res.set('Cache-Control', 'no-store').json({ ok: true, data: { estimate } });
}

export async function lookupLocation(req, res) {
  const location = resolveLocationQuery(res.locals.query);
  res.set('Cache-Control', 'no-store').json({ ok: true, data: { location } });
}

const sortOrders = {
  helpful: { helpfulCount: -1, createdAt: -1, _id: -1 },
  newest: { createdAt: -1, _id: -1 },
  highest: { rating: -1, createdAt: -1, _id: -1 },
  lowest: { rating: 1, createdAt: -1, _id: -1 },
};

function serializeReview(doc, userId) {
  const { votes, voters, ...rest } = doc;
  let userVote = null;
  if (userId) {
    const uid = String(userId);
    const match = Array.isArray(votes) ? votes.find(v => String(v.userId) === uid) : null;
    if (match) {
      userVote = match.value;
    } else if (Array.isArray(voters)) {
      const legacy = voters.find(v => v.key === `user:${uid}`);
      if (legacy?.vote === 'up') userVote = 'helpful';
      if (legacy?.vote === 'down') userVote = 'not_helpful';
    }
  }
  return {
    ...rest,
    helpfulCount: rest.helpfulCount ?? 0,
    notHelpfulCount: rest.notHelpfulCount ?? 0,
    userVote,
  };
}

const publicReviewSelect =
  'title body rating authorName authorLocation variantLabel helpfulCount notHelpfulCount createdAt isVerifiedPurchase';

export async function productReviews(req, res) {
  const productId = new Types.ObjectId(res.locals.params.id);
  const { page, rating, sort } = res.locals.query;
  const userId = req.user?._id ?? null;
  const baseFilter = { productId, isVerifiedPurchase: true };
  const filter = { ...baseFilter, ...(rating && { rating }) };

  const [product, reviews, counts] = await Promise.all([
    Product.findOne({ _id: productId, isActive: true }).select('ratingAvg ratingCount').lean(),
    Review.find(filter)
      .select(publicReviewSelect)
      .select(userId ? { votes: { $elemMatch: { userId } } } : {})
      .sort(sortOrders[sort] ?? sortOrders.helpful)
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Review.aggregate([
      { $match: baseFilter },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
  ]);

  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const row of counts) {
    if (breakdown[row._id] !== undefined) breakdown[row._id] = row.count;
  }

  if (!product) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  const total = rating ? breakdown[rating] : counts.reduce((sum, row) => sum + row.count, 0);
  res.json({
    ok: true,
    data: {
      reviews: reviews.map(r => serializeReview(r, userId)),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
      breakdown,
      ratingAvg: product.ratingAvg,
      ratingCount: product.ratingCount,
    },
  });
}

export async function allReviews(req, res) {
  const { page, rating, sort, q } = res.locals.query;
  const userId = req.user?._id ?? null;
  const filter = { isVerifiedPurchase: true, ...(rating && { rating }) };

  if (q) {
    const pattern = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const matchingProducts = await Product.find({ isActive: true, title: pattern }).select('_id').lean();
    filter.$or = [
      { title: pattern },
      { body: pattern },
      ...(matchingProducts.length ? [{ productId: { $in: matchingProducts.map(p => p._id) } }] : []),
    ];
  }

  const [reviews, total, counts] = await Promise.all([
    Review.find(filter)
      .populate('productId', 'title slug brand ratingAvg ratingCount')
      .select(publicReviewSelect + ' productId')
      .select(userId ? { votes: { $elemMatch: { userId } } } : {})
      .sort(sortOrders[sort] ?? sortOrders.helpful)
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Review.countDocuments(filter),
    Review.aggregate([
      { $match: { isVerifiedPurchase: true } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
  ]);

  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  for (const row of counts) {
    if (breakdown[row._id] !== undefined) breakdown[row._id] = row.count;
  }

  res.json({
    ok: true,
    data: {
      reviews: reviews.map(doc => {
        const { productId, ...rest } = serializeReview(doc, userId);
        return {
          ...rest,
          product: productId && typeof productId === 'object' ? productId : null,
        };
      }),
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
      breakdown,
    },
  });
}

export async function voteReview(req, res) {
  const reviewId = new Types.ObjectId(res.locals.params.id);
  const userId = new Types.ObjectId(req.user._id);
  const { vote: targetValue } = res.locals.body;
  const now = new Date();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const existing = await Review.findById(reviewId).select('votes helpfulCount notHelpfulCount').lean();
    if (!existing) throw new ApiError(404, 'REVIEW_NOT_FOUND', 'Review not found.');

    const prevVote = (existing.votes ?? []).find(v => String(v.userId) === String(userId))?.value ?? null;
    let updated = null;
    let resultVote = null;

    if (prevVote === null) {
      const incField = targetValue === 'helpful' ? 'helpfulCount' : 'notHelpfulCount';
      updated = await Review.findOneAndUpdate(
        { _id: reviewId, 'votes.userId': { $ne: userId } },
        {
          $push: { votes: { userId, value: targetValue, updatedAt: now } },
          $inc: { [incField]: 1 },
        },
        { returnDocument: 'after', projection: 'helpfulCount notHelpfulCount' },
      ).lean();
      resultVote = targetValue;
    } else if (prevVote === targetValue) {
      const decField = targetValue === 'helpful' ? 'helpfulCount' : 'notHelpfulCount';
      updated = await Review.findOneAndUpdate(
        { _id: reviewId, votes: { $elemMatch: { userId, value: targetValue } } },
        [
          {
            $set: {
              votes: {
                $filter: {
                  input: '$votes',
                  as: 'v',
                  cond: { $ne: ['$$v.userId', userId] },
                },
              },
              [decField]: { $max: [0, { $subtract: [{ $ifNull: [`$${decField}`, 0] }, 1] }] },
            },
          },
        ],
        { returnDocument: 'after', projection: 'helpfulCount notHelpfulCount', updatePipeline: true },
      ).lean();
      resultVote = null;
    } else {
      const decField = prevVote === 'helpful' ? 'helpfulCount' : 'notHelpfulCount';
      const incField = targetValue === 'helpful' ? 'helpfulCount' : 'notHelpfulCount';
      updated = await Review.findOneAndUpdate(
        { _id: reviewId, votes: { $elemMatch: { userId, value: prevVote } } },
        [
          {
            $set: {
              votes: {
                $map: {
                  input: '$votes',
                  as: 'v',
                  in: {
                    $cond: [
                      { $eq: ['$$v.userId', userId] },
                      { userId, value: targetValue, updatedAt: now },
                      '$$v',
                    ],
                  },
                },
              },
              [decField]: { $max: [0, { $subtract: [{ $ifNull: [`$${decField}`, 0] }, 1] }] },
              [incField]: { $add: [{ $ifNull: [`$${incField}`, 0] }, 1] },
            },
          },
        ],
        { returnDocument: 'after', projection: 'helpfulCount notHelpfulCount', updatePipeline: true },
      ).lean();
      resultVote = targetValue;
    }

    if (updated) {
      res.json({
        ok: true,
        data: {
          reviewId: String(reviewId),
          helpfulCount: updated.helpfulCount ?? 0,
          notHelpfulCount: updated.notHelpfulCount ?? 0,
          userVote: resultVote,
        },
      });
      return;
    }
  }

  throw new ApiError(409, 'VOTE_CONFLICT', 'Could not update vote due to a concurrent change. Try again.');
}
