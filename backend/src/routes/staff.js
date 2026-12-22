import { Router } from 'express';
import { z } from 'zod';
import { auth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import * as staff from '../controllers/staff.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i).toLowerCase();
const page = z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(1_000_000)).default(1);
const imageUrl = z.string().trim().min(1).max(500)
  .refine(value => /^https?:\/\//i.test(value) || value.startsWith('/'), 'Use an http(s) URL or root path.');
const empty = z.strictObject({});

const inventoryQuery = z.strictObject({
  lowStockOnly: z.enum(['true', 'false']).transform(v => v === 'true').optional(),
  q: z.string().trim().min(1).max(120).optional(),
  page,
});

const stockBody = z.strictObject({
  stockQty: z.int().nonnegative(),
  lowStockThreshold: z.int().nonnegative().optional(),
});

const ordersQuery = z.strictObject({
  status: z.enum(['PENDING_PAYMENT', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED']).optional(),
  q: z.string().trim().min(1).max(120).optional(),
  page,
});

const orderStatusBody = z.strictObject({
  orderStatus: z.enum(['SHIPPED', 'DELIVERED']),
  hubCode: z.string().trim().min(1).max(32).optional(),
  location: z.string().trim().min(1).max(160).optional(),
  city: z.string().trim().min(1).max(80).optional(),
  state: z.string().trim().min(1).max(80).optional(),
  facilityType: z.enum(['ORIGIN_WAREHOUSE', 'REGIONAL_HUB', 'SORTING_GODOWN', 'LOCAL_DISPATCH', 'DESTINATION']).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  note: z.string().trim().min(1).max(300).optional(),
  outForDelivery: z.boolean().optional(),
});

const productCopyBody = z.strictObject({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().min(1).max(4000).optional(),
  variantImages: z.array(z.strictObject({
    variantId: objectId,
    images: z.array(imageUrl).min(1).max(10),
  })).min(1).max(50).optional(),
}).refine(
  data => data.title !== undefined || data.description !== undefined || data.variantImages !== undefined,
  { message: 'Provide title, description, or variantImages to update.' },
);

function validate({ query = empty, params = empty, body = empty } = {}) {
  return (req, res, next) => {
    res.locals.query = query.parse(req.query);
    res.locals.params = params.parse(req.params);
    res.locals.body = body.parse(req.body ?? {});
    next();
  };
}

const staffGuard = [auth, requireRole('STAFF')];

export const staffRouter = Router();
staffRouter.get('/staff/inventory', staffGuard, validate({ query: inventoryQuery }), staff.listInventory);
staffRouter.patch('/staff/variants/:id/stock', staffGuard,
  validate({ params: z.strictObject({ id: objectId }), body: stockBody }), staff.updateVariantStock);
staffRouter.get('/staff/orders', staffGuard, validate({ query: ordersQuery }), staff.listStaffOrders);
staffRouter.patch('/staff/orders/:id/status', staffGuard,
  validate({ params: z.strictObject({ id: objectId }), body: orderStatusBody }), staff.updateOrderStatus);
staffRouter.patch('/staff/products/:id', staffGuard,
  validate({ params: z.strictObject({ id: objectId }), body: productCopyBody }), staff.updateProductCopy);
