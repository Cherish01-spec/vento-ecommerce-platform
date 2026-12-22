import mongoose from 'mongoose';
import { env } from './env.js';
import { User } from '../models/User.js';
import { OtpSession } from '../models/OtpSession.js';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';
import { Review } from '../models/Review.js';
import { Cart } from '../models/Cart.js';
import { Wishlist } from '../models/Wishlist.js';
import { Address } from '../models/Address.js';
import { Coupon } from '../models/Coupon.js';
import { StockReservation } from '../models/StockReservation.js';
import { Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';

const cached = (globalThis.__ventoDb ??= { promise: null, ready: false });

export async function connectDb() {
  if (!env.MONGODB_URI) {
    if (env.NODE_ENV !== 'test') {
      throw Object.assign(new Error('MONGODB_URI is required.'), { code: 'MISSING_MONGODB_URI' });
    }
    console.info('MongoDB skipped (test mode, no URI).');
    return;
  }

  if (cached.ready && mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!cached.promise) {
    cached.promise = (async () => {
      const skipRuntimeIndexSync = env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
        autoIndex: !skipRuntimeIndexSync,
      });
      if (!skipRuntimeIndexSync) {
        const models = [User, OtpSession, Category, Product, ProductVariant, Review,
          Cart, Wishlist, Address, Coupon, StockReservation, Order, Payment];
        await Promise.all(models.map(model => model.init()));
      }
      cached.ready = true;
      console.info('MongoDB connected.');
      return mongoose.connection;
    })().catch(error => {
      cached.promise = null;
      cached.ready = false;
      throw error;
    });
  }

  return cached.promise;
}

export async function disconnectDb() {
  cached.promise = null;
  cached.ready = false;
  await mongoose.disconnect();
}
