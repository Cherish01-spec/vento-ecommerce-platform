import mongoose from 'mongoose';
import { env } from './env.js';
import { User } from '../models/User.js';
import { OtpSession } from '../models/OtpSession.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';
import { Review } from '../models/Review.js';

export async function connectDb() {
  if (!env.MONGODB_URI) {
    if (env.NODE_ENV !== 'test') {
      throw Object.assign(new Error('MONGODB_URI is required.'), { code: 'MISSING_MONGODB_URI' });
    }
    console.info('MongoDB skipped (test mode, no URI).');
    return;
  }

  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  const models = [User, OtpSession, Category, Product, ProductVariant, Review];
  await Promise.all(models.map(model => model.init()));
  console.info('MongoDB connected.');
}

export async function disconnectDb() {
  await mongoose.disconnect();
}
