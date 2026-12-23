import { env } from './env.js';

export const stripe = env.STRIPE_SECRET_KEY
  ? new (await import('stripe')).default(env.STRIPE_SECRET_KEY, { maxNetworkRetries: 2 }) : null;

export const paymentMode = stripe ? 'STRIPE' : env.DEMO_MODE ? 'DEMO_SIM' : 'COD';
