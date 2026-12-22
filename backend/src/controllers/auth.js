import { env } from '../config/env.js';
import { ApiError } from '../middleware/errorHandler.js';
import { User } from '../models/User.js';
import { hashPassword, matchesPassword } from '../services/password.js';
import { issueOtp, resendOtp, verifyOtp } from '../services/otpService.js';
import { clearSession, issueSession } from '../services/session.js';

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
  }).select('+passwordHash _id name email role isDemo authVersion').lean();
  const matches = await matchesPassword(password, user?.passwordHash);
  if (!user || !matches) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  res.json({ ok: true, data: await issueOtp(user) });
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
  res.json({ ok: true, data: { loggedOut: true } });
}
