import mongoose from 'mongoose';
import { env } from './env.js';
import { monitorQueries } from '../middleware/timing.js';

const cached = (globalThis.__ventoDb ??= { connection: null, promise: null });

export async function connectDb() {
  if (!env.MONGODB_URI) {
    if (env.NODE_ENV !== 'test') {
      throw Object.assign(new Error('MONGODB_URI is required.'), { code: 'MISSING_MONGODB_URI' });
    }
    console.info('MongoDB skipped (test mode, no URI).');
    return;
  }

  if (cached.connection?.readyState === 1) return cached.connection;
  if (!cached.promise) {
    const runtime = env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
    cached.promise = mongoose.connect(env.MONGODB_URI, {
      maxPoolSize: 10, minPoolSize: 1, serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 20000, bufferCommands: false, monitorCommands: true,
      autoIndex: !runtime, autoCreate: !runtime,
    }).then(async db => {
      monitorQueries(db.connection.getClient());
      if (!runtime) await Promise.all(Object.values(db.models).map(model => model.init()));
      cached.connection = db.connection;
      return cached.connection;
    }).finally(() => { cached.promise = null; });
  }
  return cached.promise;
}

export async function disconnectDb() {
  cached.promise = null;
  cached.connection = null;
  await mongoose.disconnect();
}
