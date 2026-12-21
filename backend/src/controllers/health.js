import { env } from '../config/env.js';
import { paymentMode } from '../config/stripe.js';

export function getHealth(req, res) {
  res.set('Cache-Control', 'no-store').json({
    ok: true,
    data: { status: 'ok', demoMode: env.DEMO_MODE, paymentMode },
  });
}
