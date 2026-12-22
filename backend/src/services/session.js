import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const lifetime = 60 * 60 * 8;
const cookieName = 'vento_session';
const isProd = env.NODE_ENV === 'production';
const options = {
  path: '/',
  httpOnly: true,
  sameSite: isProd ? 'none' : 'lax',
  secure: isProd,
};

export function issueSession(res, user) {
  const userId = user.id ?? String(user._id);
  const token = jwt.sign(
    { version: user.authVersion, demoMode: env.DEMO_MODE },
    env.JWT_SECRET,
    { algorithm: 'HS256', subject: userId, expiresIn: lifetime, issuer: 'vento' },
  );
  res.cookie(cookieName, token, { ...options, maxAge: lifetime * 1000 });
  return token;
}

export function readSession(req) {
  const authHeader = req.get?.('authorization') ?? req.headers?.authorization;
  const bearer = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;
  const token = bearer || req.cookies?.[cookieName];
  if (typeof token !== 'string' || !token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'vento' });
    if (payload.demoMode !== env.DEMO_MODE || !Number.isInteger(payload.version)
      || !/^[a-f0-9]{24}$/.test(payload.sub)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function clearSession(res) {
  res.clearCookie(cookieName, options);
}
