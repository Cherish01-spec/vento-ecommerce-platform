import { Router } from 'express';
import { z } from 'zod';
import { auth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { attributePattern, slugPattern } from '../models/Category.js';
import { roles } from '../models/User.js';
import * as admin from '../controllers/admin.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i).toLowerCase();
const slug = z.string().trim().toLowerCase().min(1).max(120).regex(slugPattern);
const page = z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(1_000_000)).default(1);
const days = z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(365)).default(30);
const imageUrl = z.string().trim().min(1).max(500)
  .refine(value => /^https?:\/\//i.test(value) || value.startsWith('/'), 'Use an http(s) URL or root path.');
const empty = z.strictObject({});

const templateSchema = z.strictObject({
  key: z.string().trim().toLowerCase().regex(attributePattern),
  label: z.string().trim().min(1).max(80),
  values: z.array(z.string().trim().min(1).max(80)).min(1).max(50),
});

const categoryCreate = z.strictObject({
  name: z.string().trim().min(1).max(120),
  slug,
  parentId: objectId.nullable().optional(),
  attributeTemplates: z.array(templateSchema).max(30).optional(),
});

const categoryUpdate = categoryCreate.partial()
  .refine(data => Object.keys(data).length > 0, { message: 'Provide at least one field to update.' });

const productQuery = z.strictObject({
  q: z.string().trim().min(1).max(120).optional(),
  categoryId: objectId.optional(),
  isActive: z.enum(['true', 'false']).transform(v => v === 'true').optional(),
  page,
});

const highlightItem = z.strictObject({
  label: z.string().trim().min(1).max(80),
  value: z.string().trim().min(1).max(200),
});

const productDetails = z.strictObject({
  features: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
  fullDescription: z.string().trim().min(1).max(4000).optional(),
  careWarranty: z.string().trim().min(1).max(500).optional(),
});

const productCreate = z.strictObject({
  title: z.string().trim().min(1).max(200),
  slug,
  description: z.string().trim().min(1).max(4000),
  brand: z.string().trim().min(1).max(120).optional(),
  categoryId: objectId,
  tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(20).optional(),
  highlights: z.array(highlightItem).max(20).optional(),
  details: productDetails.optional(),
  serviceBadges: z.array(z.string().trim().min(1).max(80)).max(10).optional(),
  deliveryEstimateDays: z.int().min(1).max(30).optional(),
  dealBadge: z.string().trim().min(1).max(40).optional(),
  isActive: z.boolean().optional(),
});

const productUpdate = productCreate.partial()
  .refine(data => Object.keys(data).length > 0, { message: 'Provide at least one field to update.' });

const variantQuery = z.strictObject({
  productId: objectId.optional(),
  q: z.string().trim().min(1).max(120).optional(),
  page,
});

const attributesMap = z.record(
  z.string().trim().toLowerCase().regex(attributePattern),
  z.string().trim().min(1).max(80),
).refine(map => Object.keys(map).length <= 20);

const variantCreate = z.strictObject({
  productId: objectId,
  sku: z.string().trim().toUpperCase().min(1).max(64),
  attributes: attributesMap,
  priceCents: z.int().positive(),
  compareAtCents: z.int().positive().optional(),
  stockQty: z.int().nonnegative(),
  lowStockThreshold: z.int().nonnegative().optional(),
  images: z.array(imageUrl).min(1).max(10),
  isActive: z.boolean().optional(),
}).refine(data => data.compareAtCents === undefined || data.compareAtCents >= data.priceCents, {
  path: ['compareAtCents'],
  message: 'Compare-at price must be greater than or equal to price.',
});

const variantUpdate = z.strictObject({
  sku: z.string().trim().toUpperCase().min(1).max(64).optional(),
  attributes: attributesMap.optional(),
  priceCents: z.int().positive().optional(),
  compareAtCents: z.int().positive().nullable().optional(),
  stockQty: z.int().nonnegative().optional(),
  lowStockThreshold: z.int().nonnegative().optional(),
  images: z.array(imageUrl).min(1).max(10).optional(),
  isActive: z.boolean().optional(),
}).refine(data => Object.keys(data).length > 0, { message: 'Provide at least one field to update.' });

const couponCode = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{1,64}$/);
const couponCreate = z.strictObject({
  code: couponCode,
  type: z.enum(['PERCENT', 'FIXED']),
  percent: z.int().min(1).max(100).optional(),
  valueCents: z.int().positive().optional(),
  minSubtotalCents: z.int().nonnegative().optional(),
  maxDiscountCents: z.int().positive().optional(),
  maxUses: z.int().positive().optional(),
  perUserLimit: z.int().positive().optional(),
  expiresAt: z.coerce.date().optional(),
  isActive: z.boolean().optional(),
});

const couponUpdate = z.strictObject({
  code: couponCode.optional(),
  type: z.enum(['PERCENT', 'FIXED']).optional(),
  percent: z.int().min(1).max(100).nullable().optional(),
  valueCents: z.int().positive().nullable().optional(),
  minSubtotalCents: z.int().nonnegative().optional(),
  maxDiscountCents: z.int().positive().nullable().optional(),
  maxUses: z.int().positive().nullable().optional(),
  perUserLimit: z.int().positive().nullable().optional(),
  expiresAt: z.coerce.date().nullable().optional(),
  isActive: z.boolean().optional(),
}).refine(data => Object.keys(data).length > 0, { message: 'Provide at least one field to update.' });

const usersQuery = z.strictObject({
  role: z.enum(roles).optional(),
  isActive: z.enum(['true', 'false']).transform(v => v === 'true').optional(),
  q: z.string().trim().min(1).max(120).optional(),
  page,
});

const userUpdate = z.strictObject({
  role: z.enum(roles).optional(),
  isActive: z.boolean().optional(),
}).refine(data => data.role !== undefined || data.isActive !== undefined, {
  message: 'Provide role or isActive to update.',
});

function validate({ query = empty, params = empty, body = empty } = {}) {
  return (req, res, next) => {
    res.locals.query = query.parse(req.query);
    res.locals.params = params.parse(req.params);
    res.locals.body = body.parse(req.body ?? {});
    next();
  };
}

const idParam = z.strictObject({ id: objectId });
const adminGuard = [auth, requireRole('ADMIN')];

export const adminRouter = Router();

adminRouter.get('/admin/categories', adminGuard, validate(), admin.listCategories);
adminRouter.post('/admin/categories', adminGuard, validate({ body: categoryCreate }), admin.createCategory);
adminRouter.get('/admin/categories/:id', adminGuard, validate({ params: idParam }), admin.getCategory);
adminRouter.patch('/admin/categories/:id', adminGuard, validate({ params: idParam, body: categoryUpdate }), admin.updateCategory);
adminRouter.delete('/admin/categories/:id', adminGuard, validate({ params: idParam }), admin.deleteCategory);

adminRouter.get('/admin/products', adminGuard, validate({ query: productQuery }), admin.listAdminProducts);
adminRouter.post('/admin/products', adminGuard, validate({ body: productCreate }), admin.createProduct);
adminRouter.get('/admin/products/:id', adminGuard, validate({ params: idParam }), admin.getAdminProduct);
adminRouter.patch('/admin/products/:id', adminGuard, validate({ params: idParam, body: productUpdate }), admin.updateProduct);
adminRouter.delete('/admin/products/:id', adminGuard, validate({ params: idParam }), admin.deleteProduct);

adminRouter.get('/admin/variants', adminGuard, validate({ query: variantQuery }), admin.listAdminVariants);
adminRouter.post('/admin/variants', adminGuard, validate({ body: variantCreate }), admin.createVariant);
adminRouter.get('/admin/variants/:id', adminGuard, validate({ params: idParam }), admin.getAdminVariant);
adminRouter.patch('/admin/variants/:id', adminGuard, validate({ params: idParam, body: variantUpdate }), admin.updateVariant);
adminRouter.delete('/admin/variants/:id', adminGuard, validate({ params: idParam }), admin.deleteVariant);

adminRouter.get('/admin/coupons', adminGuard, validate(), admin.listCoupons);
adminRouter.post('/admin/coupons', adminGuard, validate({ body: couponCreate }), admin.createCoupon);
adminRouter.get('/admin/coupons/:id', adminGuard, validate({ params: idParam }), admin.getCoupon);
adminRouter.patch('/admin/coupons/:id', adminGuard, validate({ params: idParam, body: couponUpdate }), admin.updateCoupon);
adminRouter.delete('/admin/coupons/:id', adminGuard, validate({ params: idParam }), admin.deleteCoupon);

adminRouter.get('/admin/users', adminGuard, validate({ query: usersQuery }), admin.listUsers);
adminRouter.patch('/admin/users/:id', adminGuard, validate({ params: idParam, body: userUpdate }), admin.updateUser);

adminRouter.get('/admin/analytics', adminGuard, validate({ query: z.strictObject({ days }) }), admin.getAnalytics);
