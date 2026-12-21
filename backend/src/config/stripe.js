import Stripe from 'stripe';
import { env } from './env.js';

export const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;

// This identifies the configured adapter. Simulator access also requires DEMO_MODE.
export const paymentMode = stripe ? 'STRIPE' : 'DEMO_SIM';
