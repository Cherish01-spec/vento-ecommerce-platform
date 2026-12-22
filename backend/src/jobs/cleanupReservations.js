import { StockReservation } from '../models/StockReservation.js';
import { Payment } from '../models/Payment.js';
import { retryRefund, settle } from '../services/paymentAdapter.js';

export async function cleanupReservations() {
  const holds = StockReservation.find({ status: 'HELD', expiresAt: { $lte: new Date() } })
    .select('checkoutId').sort({ expiresAt: 1 }).lean();
  for await (const hold of holds) {
    // The transaction checks expiry again. A concurrent success can already own this hold.
    try { await settle(hold.checkoutId, 'PENDING'); }
    catch { console.error('Could not release reservation', hold._id); }
  }
  for await (const payment of Payment.find({ status: 'REFUND_PENDING' })) {
    try { await retryRefund(payment); }
    catch { console.error('Could not complete refund', payment._id); }
  }
}

let intervalActive = false;
let lastLazyCleanupAt = 0;
let lazyCleanupPromise = null;

export async function runLazyCleanup({ minIntervalMs = 30_000 } = {}) {
  if (intervalActive) return;
  const now = Date.now();
  if (now - lastLazyCleanupAt < minIntervalMs && !lazyCleanupPromise) return;
  lazyCleanupPromise ??= cleanupReservations()
    .then(() => { lastLazyCleanupAt = Date.now(); })
    .catch(() => { console.error('Lazy reservation cleanup failed.'); })
    .finally(() => { lazyCleanupPromise = null; });
  await lazyCleanupPromise;
}

export function startCleanup() {
  if (process.env.VERCEL) return async () => {};
  intervalActive = true;
  let active;
  function tick() {
    active ??= cleanupReservations()
      .catch(() => console.error('Reservation cleanup failed.'))
      .finally(() => { active = undefined; });
  }
  tick();
  const timer = setInterval(tick, 60000);
  timer.unref();
  return async () => {
    intervalActive = false;
    clearInterval(timer);
    await active;
  };
}
