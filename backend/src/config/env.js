import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { legacyPaise } from '../services/rupees.js';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const secret = z.string().trim().min(32).refine(value => !value.startsWith('replace-with-'));
const originSchema = z.url({ protocol: /^https?$/ }).transform(value => new URL(value).origin);

const settings = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(5000),
  CLIENT_URL: originSchema.default('http://localhost:5173'),
  CORS_ORIGIN: z.string().trim().default('').transform((raw, ctx) => {
    if (!raw) return [];
    const list = raw.split(',').map(part => part.trim()).filter(Boolean);
    const origins = [];
    for (const entry of list) {
      const parsed = originSchema.safeParse(entry);
      if (!parsed.success) {
        ctx.addIssue({ code: 'custom', message: 'Invalid CORS origin URL' });
        return z.NEVER;
      }
      origins.push(parsed.data);
    }
    return origins;
  }),
  ALLOW_REGISTRATION: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  DEMO_MODE: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  MONGODB_URI: z.string().trim().regex(/^mongodb(?:\+srv)?:\/\/[^\s]+$/).or(z.literal('')).default(''),
  JWT_SECRET: secret,
  OTP_PEPPER: secret,
  SMTP_HOST: z.string().trim().default(''),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.email().or(z.literal('')).default(''),
  RESERVATION_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  SHIPPING_PAISE: z.coerce.number().int().nonnegative().optional(),
  SHIPPING_CENTS: z.coerce.number().int().nonnegative().default(0),
  TAX_BPS: z.coerce.number().int().min(0).max(10000).default(0),
  STRIPE_SECRET_KEY: z.string().trim().regex(/^(?:sk_test_\S+)?$/).default(''),
  STRIPE_WEBHOOK_SECRET: z.string().trim().regex(/^(?:whsec_\S+)?$/).default(''),
  PAYMENT_CURRENCY: z.string().trim().toLowerCase().pipe(z.enum(['inr', 'usd'])).default('inr'),
}).refine(config => config.JWT_SECRET !== config.OTP_PEPPER, {
  path: ['JWT_SECRET', 'OTP_PEPPER'],
}).refine(config => Boolean(config.STRIPE_SECRET_KEY) === Boolean(config.STRIPE_WEBHOOK_SECRET), {
  path: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
  message: 'Set both Stripe sandbox credentials or leave both blank.',
});

const result = settings.safeParse(process.env);
if (!result.success) {
  // Show field names only. Validation errors can include secret values.
  const fields = result.error.issues.flatMap(issue => issue.path);
  throw new Error('Invalid environment settings: ' + fields.join(', '));
}

// Older local .env files may still specify USD and shipping in cents.
const { SHIPPING_CENTS, SHIPPING_PAISE, PAYMENT_CURRENCY, CORS_ORIGIN, ...config } = result.data;
const corsOrigins = [...new Set([...(CORS_ORIGIN ?? []), config.CLIENT_URL])];
export const env = Object.freeze({
  ...config,
  CORS_ORIGINS: Object.freeze(corsOrigins),
  PAYMENT_CURRENCY: 'inr',
  SHIPPING_PAISE: SHIPPING_PAISE ?? (PAYMENT_CURRENCY === 'usd' ? legacyPaise(SHIPPING_CENTS) : SHIPPING_CENTS),
});
