import { waitUntil } from '@vercel/functions';
import { env } from '../config/env.js';
import { outsideRequest } from '../middleware/timing.js';
import { connectForRequest } from '../middleware/database.js';
import { ApiError } from '../middleware/errorHandler.js';
import { User, roles } from '../models/User.js';
import { hashPassword, matchesPassword, needsRehash } from '../services/password.js';
import { issueOtp, resendOtp, verifyOtp } from '../services/otpService.js';
import { clearSession, issueSession, readSession } from '../services/session.js';

function publicUser({ id, _id, name, email, role, isDemo }) {
  return { id: id ?? String(_id), name, email, role, isDemo };
}

export async function register(req, res) {
  const { name, email, password } = req.body;
  const user = await User.create({ name, email, passwordHash: await hashPassword(password) });
  res.status(201).json({ ok: true, data: { user: publicUser(user) } });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await User.findOne({
    email, isActive: true, ...(!env.DEMO_MODE && { isDemo: false }),
  }).select('passwordHash _id email authVersion').lean();
  const matches = await matchesPassword(password, user?.passwordHash);
  if (!user || !matches) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  const challenge = await issueOtp(user);
  // Migrate old hashes only after a valid password, without racing a password change.
  if (needsRehash(user.passwordHash)) {
    const migrate = outsideRequest(() => hashPassword(password).then(passwordHash =>
      User.updateOne({ _id: user._id, passwordHash: user.passwordHash }, { $set: { passwordHash } })
    )).catch(() => console.warn('Password cost migration deferred.'));
    if (process.env.VERCEL) waitUntil(migrate);
  }
  res.json({ ok: true, data: challenge });
}

export async function verify(req, res) {
  const user = await verifyOtp(req.body.pendingToken, req.body.otp);
  const sessionToken = issueSession(res, user);
  res.json({ ok: true, data: { user: publicUser(user), sessionToken } });
}

export async function resend(req, res) {
  res.json({ ok: true, data: await resendOtp(req.body.pendingToken) });
}

export function me(req, res) {
  res.json({ ok: true, data: { user: publicUser(req.user) } });
}

export async function logout(req, res) {
  clearSession(res);
  const session = readSession(req);
  // Revoke the bearer fallback in a single indexed write, even when cookies are blocked.
  if (session) {
    await connectForRequest(res);
    await User.updateOne({
      _id: session.sub, authVersion: session.version, isActive: true, role: { $in: roles },
      ...(!env.DEMO_MODE && { isDemo: false }),
    }, { $inc: { authVersion: 1 } });
  }
  res.json({ ok: true, data: { loggedOut: true } });
}
