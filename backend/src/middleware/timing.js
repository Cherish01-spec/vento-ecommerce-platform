import { AsyncLocalStorage } from 'node:async_hooks';

const context = new AsyncLocalStorage();
const monitored = new WeakSet();

// Keep command contents out of telemetry. Count overlapping queries only once.
export function monitorQueries(client) {
  if (monitored.has(client)) return;
  monitored.add(client);
  const running = new Map();
  client.on('commandStarted', ({ requestId }) => {
    const stats = context.getStore();
    if (!stats) return;
    running.set(requestId, stats);
    if (stats.active++ === 0) stats.start = performance.now();
  });
  function end({ requestId }) {
    const stats = running.get(requestId);
    if (!stats) return;
    running.delete(requestId);
    if (--stats.active === 0) stats.db += performance.now() - stats.start;
  }
  client.on('commandSucceeded', end);
  client.on('commandFailed', end);
}

// Background work may outlive the response and must not skew its DB time.
export const outsideRequest = task => context.exit(task);

export function timing(req, res, next) {
  const start = performance.now();
  const stats = { active: 0, db: 0 };
  const writeHead = res.writeHead;
  res.writeHead = function (...args) {
    const total = performance.now() - start;
    res.set('Server-Timing', [
      'connect;dur=' + (res.locals.connectMs ?? 0).toFixed(1),
      'db;dur=' + stats.db.toFixed(1),
      'total;dur=' + total.toFixed(1),
    ].join(', '));
    return writeHead.apply(this, args);
  };
  context.run(stats, next);
}
