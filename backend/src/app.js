import { outsideRequest, timing } from './middleware/timing.js';
import { waitUntil } from '@vercel/functions';
import { connectDb } from './config/db.js';
import express from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { database } from './middleware/database.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { catalogRouter } from './routes/catalog.js';
import { commerceRouter } from './routes/commerce.js';
import { ordersRouter } from './routes/orders.js';
import { staffRouter } from './routes/staff.js';
import { adminRouter } from './routes/admin.js';
import { webhook } from './controllers/commerce.js';
import { demoUsers } from './seed/seedUsers.js';

export const app = express();

app.set('trust proxy', 1);
app.use(helmet());
app.use(timing);
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.vary('Origin');
  const origin = req.get('origin');
  if (env.CORS_ORIGINS.includes(origin)) res.set('Timing-Allow-Origin', origin);
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
  exposedHeaders: ['Server-Timing'],
  maxAge: 86400,
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
}));
if (env.NODE_ENV !== 'test') app.use(morgan(':method :status :response-time ms'));
app.use(cookieParser());
app.get('/', (req, res) => {
  res.json({ ok: true, data: { service: 'vento-api', health: '/api/health' } });
});

app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }), database, webhook);
app.use(express.json({ limit: '100kb' }));
app.use('/api/health', healthRouter);
if (env.DEMO_MODE) {
  app.get('/api/demo/credentials', (req, res) => {
    // Start the shared pool while the visitor chooses a role, without delaying autofill.
    if (process.env.VERCEL && env.MONGODB_URI) {
      waitUntil(outsideRequest(connectDb).catch(() => console.warn('Demo connection warmup deferred.')));
    }
    const credentials = demoUsers.map(({ role, email, password }) => ({ role, email, password }));
    res.json({ ok: true, data: { credentials } });
  });
}
app.use('/api/auth', authRouter);
app.use('/api', database);
// Compress public catalogue JSON only. Leave sessions, private data and webhooks alone.
app.use(['/api/categories', '/api/products'], compression({
  filter: (req, res) => req.method === 'GET' && !req.path.endsWith('/reviews') && compression.filter(req, res),
}));
app.use('/api', catalogRouter);
app.use('/api', commerceRouter);
app.use('/api', ordersRouter);
app.use('/api', staffRouter);
app.use('/api', adminRouter);
app.use(notFound);
app.use(errorHandler);

export default app;
