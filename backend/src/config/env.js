import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });

const settings = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(5000),
  CLIENT_URL: z.url({ protocol: /^https?$/ }).default('http://localhost:5173')
    .transform(value => new URL(value).origin),
  DEMO_MODE: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  MONGODB_URI: z.string().trim().regex(/^mongodb(?:\+srv)?:\/\/[^\s]+$/).or(z.literal('')).default(''),
  JWT_SECRET: z.string().optional(),
  OTP_PEPPER: z.string().optional(),
  RESERVATION_TTL_MINUTES: z.coerce.number().int().positive().default(15),
  STRIPE_SECRET_KEY: z.string().trim().regex(/^(?:sk_test_\S+)?$/).default(''),
  STRIPE_WEBHOOK_SECRET: z.string().trim().regex(/^(?:whsec_\S+)?$/).default(''),
  PAYMENT_CURRENCY: z.string().trim().toLowerCase().regex(/^[a-z]{3}$/).default('usd'),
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
