import { Router } from 'express';
import { z } from 'zod';
import { attributePattern, slugPattern } from '../models/Category.js';
import { auth, optionalAuth } from '../middleware/auth.js';
import {
  allReviews, categories, lookupLocation, products, productDelivery, productDetail, productReviews, voteReview,
} from '../controllers/catalog.js';

const slug = z.string().trim().toLowerCase().max(120).regex(slugPattern);
const integer = z.string().regex(/^\d+$/).transform(Number).pipe(z.int().nonnegative());
const page = integer.pipe(z.int().min(1).max(1_000_000)).default(1);
const rating = z.string().regex(/^[1-5]$/).transform(Number).pipe(z.int().min(1).max(5)).optional();
const reviewSort = z.enum(['helpful', 'newest', 'highest', 'lowest']).default('helpful');
const value = z.string().trim().min(1).max(80);
const attributeFilters = z.record(
  z.string().regex(attributePattern),
  z.union([value, z.array(value).min(1).max(20)]),
).refine(map => Object.keys(map).length > 0 && Object.keys(map).length <= 12);

// Accept a JSON object or a short URL form such as color:Black,size:L.
const attrs = z.string().trim().min(1).max(1500).transform((raw, ctx) => {
  try {
    if (raw.startsWith('{')) return JSON.parse(raw);
    const pairs = raw.split(',').map(pair => pair.split(':').map(part => part.trim()));
    if (pairs.every(pair => pair.length === 2) && new Set(pairs.map(([k]) => k)).size === pairs.length) {
      return Object.fromEntries(pairs);
    }
  } catch {
    // Report malformed JSON through the shared validation envelope.
  }
  ctx.addIssue({ code: 'custom', message: 'Invalid attribute filters.' });
  return z.NEVER;
}).pipe(attributeFilters);

const filters = z.strictObject({
  q: z.string().trim().min(1).max(120).optional(),
  category: slug.optional(),
  brand: value.optional(),
  minPrice: integer.optional(),
  maxPrice: integer.optional(),
  attrs: attrs.optional(),
  inStock: z.enum(['true', 'false']).transform(v => v === 'true').optional(),
  sort: z.enum(['newest', 'relevance', 'price_asc', 'price_desc', 'rating', 'name']).optional(),
  page,
}).refine(({ minPrice, maxPrice }) => minPrice == null || maxPrice == null || minPrice <= maxPrice,
  { path: ['maxPrice'], message: 'Maximum price is below minimum.' });

const empty = z.strictObject({});
function validate(query = empty, params = empty, body = empty) {
  return (req, res, next) => {
    res.locals.query = query.parse(req.query);
    res.locals.params = params.parse(req.params);
    if (body !== empty) res.locals.body = body.parse(req.body ?? {});
    next();
  };
}

export const catalogRouter = Router();
const postalCode = z.string().trim().min(4).max(12)
  .regex(/^[A-Za-z0-9][A-Za-z0-9 -]{2,10}[A-Za-z0-9]$/, 'Enter a valid postal or PIN code.');
const coord = z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number);
const locationLookup = z.strictObject({
  postalCode: postalCode.optional(),
  lat: coord.pipe(z.number().min(-90).max(90)).optional(),
  lon: coord.pipe(z.number().min(-180).max(180)).optional(),
}).refine(v => Boolean(v.postalCode) || (Number.isFinite(v.lat) && Number.isFinite(v.lon)),
  { message: 'Provide a postalCode or lat/lon coordinates.' });
const reviewObjectId = z.string().regex(/^[a-f\d]{24}$/i);

catalogRouter.get('/categories', validate(), categories);
catalogRouter.get('/delivery/lookup', validate(locationLookup), lookupLocation);
catalogRouter.get('/products', validate(filters), products);
catalogRouter.get('/products/:slug', validate(empty, z.strictObject({ slug })), productDetail);
catalogRouter.get('/products/:slug/delivery', validate(
  z.strictObject({ postalCode }),
  z.strictObject({ slug }),
), productDelivery);
catalogRouter.get('/products/:id/reviews', optionalAuth, validate(
  z.strictObject({ page, rating, sort: reviewSort }),
  z.strictObject({ id: reviewObjectId }),
), productReviews);
catalogRouter.get('/reviews', optionalAuth, validate(
  z.strictObject({ page, rating, sort: reviewSort, q: z.string().trim().min(1).max(120).optional() }),
), allReviews);
catalogRouter.post('/reviews/:id/vote', auth, validate(
  empty,
  z.strictObject({ id: reviewObjectId }),
  z.strictObject({ vote: z.enum(['helpful', 'not_helpful']) }),
), voteReview);
