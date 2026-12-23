import { Router, urlencoded } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../config/env.js';
import { database } from '../middleware/database.js';
import { auth } from '../middleware/auth.js';
import { requireRole } from '../middleware/requireRole.js';
import { ApiError } from '../middleware/errorHandler.js';
import { login, logout, me, register, resend, verify } from '../controllers/auth.js';

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().min(8).max(72).refine(value => Buffer.byteLength(value) <= 72);
const pendingToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const otp = z.string().regex(/^\d{6}$/);
const empty = z.strictObject({});

function validate(shape) {
  const schema = z.strictObject(shape);
  return (req, res, next) => {
    req.body = schema.parse(req.body === undefined ? {} : req.body);
    next();
  };
}

const throttle = (limit, keyGenerator) => rateLimit({
  windowMs: 15 * 60_000, limit, standardHeaders: 'draft-8', legacyHeaders: false,
  ...(keyGenerator && { keyGenerator }),
  handler(req, res, next) {
    next(new ApiError(429, 'RATE_LIMITED', 'Too many attempts. Try again later.'));
  },
});

export const authRouter = Router();
authRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const origin = req.get('origin');
  // Simple form POSTs can cross origins without a preflight. Require a trusted Origin.
  if (req.method === 'POST' && (origin || req.is('application/x-www-form-urlencoded'))
    && !env.CORS_ORIGINS.includes(origin)) {
    throw new ApiError(403, 'FORBIDDEN', 'Untrusted request origin.');
  }
  empty.parse(req.query);
  next();
});

authRouter.post('/logout', validate({}), logout);

const customer = [database, auth, requireRole('CUSTOMER')];
const byIp = throttle(60);
const authForm = urlencoded({ extended: false, limit: '2kb' });
const byEmail = throttle(20, req => `${ipKeyGenerator(req.ip)}:${req.body.email}`);

function requireRegistration(req, res, next) {
  if (!env.ALLOW_REGISTRATION) {
    throw new ApiError(403, 'REGISTRATION_RESTRICTED',
      'New account creation is currently restricted. Please sign in using one of the available demo accounts.');
  }
  next();
}

authRouter.post('/register', requireRegistration, byIp, validate({
  name: z.string().trim().min(1).max(100),
  email: email.refine(value => !value.endsWith('@vento.demo')),
  password,
}), byEmail, database, register);
authRouter.post('/login', byIp, authForm, validate({ email, password }), byEmail, database, login);
authRouter.post('/verify-otp', byIp, authForm, validate({ pendingToken, otp }), database, verify);
authRouter.post('/resend-otp', byIp, authForm, validate({ pendingToken }), database, resend);
authRouter.get('/me', ...customer, validate({}), me);
