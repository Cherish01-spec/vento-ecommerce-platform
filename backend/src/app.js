import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { catalogRouter } from './routes/catalog.js';
import { demoUsers } from './seed/seedUsers.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
if (env.NODE_ENV !== 'test') app.use(morgan(':method :status :response-time ms'));
app.use(cookieParser());
// Mount the raw Stripe webhook before the JSON parser when checkout is added.
app.use(express.json({ limit: '100kb' }));
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api', catalogRouter);
if (env.DEMO_MODE) {
  app.get('/api/demo/credentials', (req, res) => {
    const credentials = demoUsers.map(({ role, email, password }) => ({ role, email, password }));
    res.set('Cache-Control', 'no-store').json({ ok: true, data: { credentials } });
  });
}
app.use(notFound);
app.use(errorHandler);
