import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { readSession } from '../services/session.js';
import { ApiError } from './errorHandler.js';

export async function auth(req, res, next) {
  const session = readSession(req);
  const user = session && await User.findOne({
    _id: session.sub, authVersion: session.version, isActive: true,
    ...(!env.DEMO_MODE && { isDemo: false }),
  }).select('_id name email role isDemo authVersion').lean();
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
  req.user = { ...user, id: String(user._id) };
  next();
}

export async function optionalAuth(req, res, next) {
  const session = readSession(req);
  if (session) {
    const user = await User.findOne({
      _id: session.sub, authVersion: session.version, isActive: true,
      ...(!env.DEMO_MODE && { isDemo: false }),
    }).select('_id role name').lean();
    if (user) req.user = user;
  }
  next();
}
