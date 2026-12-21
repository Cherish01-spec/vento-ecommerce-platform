import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDb() {
  if (!env.MONGODB_URI) {
    if (env.NODE_ENV !== 'test') {
      throw Object.assign(new Error('MONGODB_URI is required.'), { code: 'MISSING_MONGODB_URI' });
    }
    console.info('MongoDB skipped (test mode, no URI).');
    return;
  }

  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  console.info('MongoDB connected.');
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
