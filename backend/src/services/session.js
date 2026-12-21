import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const lifetime = 60 * 60 * 8;
const cookieName = 'vento_session';
const options = {
  path: '/',
  httpOnly: true,
  sameSite: 'lax',
  secure: env.NODE_ENV === 'production',
};

export function issueSession(res, user) {
  const token = jwt.sign(
    { version: user.authVersion, demoMode: env.DEMO_MODE },
    env.JWT_SECRET,
    { algorithm: 'HS256', subject: user.id, expiresIn: lifetime, issuer: 'vento' },
  );
  res.cookie(cookieName, token, { ...options, maxAge: lifetime * 1000 });
}

export function readSession(req) {
  const token = req.cookies?.[cookieName];
  if (typeof token !== 'string') return null;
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
