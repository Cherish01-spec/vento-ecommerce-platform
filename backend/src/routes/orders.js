import { Router } from 'express';
import { z } from 'zod';
import { auth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import * as orders from '../controllers/orders.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i).toLowerCase();
const orderNumber = z.string().trim().min(1).max(120).regex(/^[A-Za-z0-9-]+$/);
const page = z.string().regex(/^\d+$/).transform(Number).pipe(z.int().min(1).max(1_000_000)).default(1);
const empty = z.strictObject({});

const listOrdersQuery = z.strictObject({
  page,
  status: z.enum(['PENDING_PAYMENT', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED']).optional(),
});

const reviewBody = z.strictObject({
  rating: z.int().min(1).max(5),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
});

function validate({ query = empty, params = empty, body = empty } = {}) {
  return (req, res, next) => {
    res.locals.query = query.parse(req.query);
    res.locals.params = params.parse(req.params);
    res.locals.body = body.parse(req.body ?? {});
    next();
  };
}

const customer = [auth, requireRole('CUSTOMER')];

export const ordersRouter = Router();
ordersRouter.get('/orders', customer, validate({ query: listOrdersQuery }), orders.listOrders);
ordersRouter.get('/orders/:orderNumber', customer, validate({ params: z.strictObject({ orderNumber }) }), orders.getOrder);
ordersRouter.post('/orders/:orderNumber/cancel', customer, validate({ params: z.strictObject({ orderNumber }) }), orders.cancelOrder);
ordersRouter.get('/orders/:orderNumber/invoice', customer, validate({ params: z.strictObject({ orderNumber }) }), orders.downloadInvoice);

ordersRouter.get('/wishlist', customer, validate(), orders.getWishlist);
ordersRouter.post('/wishlist', customer, validate({ body: z.strictObject({ productId: objectId }) }), orders.addToWishlist);
ordersRouter.delete('/wishlist/:productId', customer, validate({ params: z.strictObject({ productId: objectId }) }), orders.removeFromWishlist);

ordersRouter.post('/products/:id/reviews', customer,
  validate({ params: z.strictObject({ id: objectId }), body: reviewBody }),
  orders.createReview);
