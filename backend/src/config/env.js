import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const secret = z.string().trim().min(32).refine(value => !value.startsWith('replace-with-'));

const settings = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(5000),
  CLIENT_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:5173')
    .transform(value => new URL(value).origin),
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
  STRIPE_SECRET_KEY: z.string().trim().regex(/^(?:sk_test_\S+)?$/).default(''),
  STRIPE_WEBHOOK_SECRET: z.string().trim().regex(/^(?:whsec_\S+)?$/).default(''),
  PAYMENT_CURRENCY: z.string().trim().toLowerCase().regex(/^[a-z]{3}$/).default('usd'),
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

export const env = Object.freeze(result.data);
