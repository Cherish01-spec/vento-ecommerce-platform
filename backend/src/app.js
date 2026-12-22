import express from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { connectDb } from './config/db.js';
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
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
}));
if (env.NODE_ENV !== 'test') app.use(morgan(':method :status :response-time ms'));
app.use(cookieParser());
app.get('/', (req, res) => {
  res.json({ ok: true, data: { service: 'vento-api', health: '/api/health' } });
});
app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb' }), async (req, res, next) => {
  try {
    await connectDb();
    return webhook(req, res, next);
  } catch (error) {
    return next(error);
  }
});
app.use(express.json({ limit: '100kb' }));
app.use('/api/health', healthRouter);
app.use('/api', async (req, res, next) => {
  try {
    await connectDb();
    next();
  } catch (error) {
    next(error);
  }
});
app.use('/api/auth', authRouter);
// Compress public catalogue JSON only. Leave sessions, private data and webhooks alone.
app.use(['/api/categories', '/api/products'], compression({
  filter: (req, res) => req.method === 'GET' && !req.path.endsWith('/reviews') && compression.filter(req, res),
}));
app.use('/api', catalogRouter);
app.use('/api', commerceRouter);
app.use('/api', ordersRouter);
app.use('/api', staffRouter);
app.use('/api', adminRouter);
if (env.DEMO_MODE) {
  app.get('/api/demo/credentials', (req, res) => {
    const credentials = demoUsers.map(({ role, email, password }) => ({ role, email, password }));
    res.set('Cache-Control', 'no-store').json({ ok: true, data: { credentials } });
  });
}
app.use(notFound);
app.use(errorHandler);

export default app;
