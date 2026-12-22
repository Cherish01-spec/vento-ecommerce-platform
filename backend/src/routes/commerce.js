import { Router } from 'express';
import { z } from 'zod';
import { auth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { paymentMode } from '../config/stripe.js';
import { methods } from '../models/fields.js';
import * as commerce from '../controllers/commerce.js';

const id = z.string().regex(/^[a-f\d]{24}$/i).toLowerCase();
const text = z.string().trim().min(1).max(120);
const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{1,64}$/);
const key = z.string().trim().min(1).max(128).regex(/^[!-~]+$/);
const empty = z.strictObject({});
const cart = z.strictObject({
  items: z.array(z.strictObject({ variantId: id, quantity: z.int().positive() })).max(100),
});
const address = z.strictObject({
  label: text.optional(), recipientName: text, phone: z.string().trim().regex(/^[+\d ()-]{5,30}$/).regex(/\d/),
  line1: text, line2: z.string().trim().max(120).optional(), city: text, state: text,
  postalCode: text.max(24), country: text, isDefault: z.boolean().optional(),
});
const checkout = z.strictObject({ addressId: id, paymentMethod: z.enum(methods), couponCode: code.optional() });
const confirmation = z.strictObject({ orderNumber: text, outcome: z.enum(['SUCCESS', 'DECLINE', 'PENDING']) });

function validate(schema) {
  return (req, res, next) => {
    empty.parse(req.query);
    if (req.params.id) res.locals.id = id.parse(req.params.id);
    if (schema === checkout) res.locals.key = key.parse(req.get('Idempotency-Key'));
    res.locals.input = schema.parse(req.body ?? {});
    next();
  };
}

const customer = [auth, requireRole('CUSTOMER')];
export const commerceRouter = Router();
commerceRouter.get('/cart', customer, validate(empty), commerce.readCart);
commerceRouter.put('/cart', customer, validate(cart), commerce.writeCart);
commerceRouter.delete('/cart', customer, validate(empty), commerce.writeCart);
commerceRouter.post('/cart/merge', customer, validate(cart.extend({ mergeKey: key })), commerce.writeCart);
commerceRouter.get('/addresses', customer, validate(empty), commerce.addresses);
commerceRouter.post('/addresses', customer, validate(address), commerce.saveAddress);
commerceRouter.patch('/addresses/:id', customer,
  validate(address.partial().refine(input => Object.keys(input).length > 0)), commerce.saveAddress);
commerceRouter.delete('/addresses/:id', customer, validate(empty), commerce.removeAddress);
commerceRouter.post('/coupons/validate', customer, validate(z.strictObject({ code })), commerce.coupon);
commerceRouter.post('/checkout/session', customer, validate(checkout), commerce.session);
if (paymentMode === 'DEMO_SIM') {
  commerceRouter.post('/checkout/demo-confirm', customer, validate(confirmation), commerce.confirm);
}
