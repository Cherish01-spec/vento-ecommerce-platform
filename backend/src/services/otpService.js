import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../middleware/errorHandler.js';
import { OtpSession } from '../models/OtpSession.js';
import { User } from '../models/User.js';

const lifetime = 5 * 60_000;
const cooldown = 60_000;
const maxAttempts = 5;
const invalid = () => new ApiError(401, 'INVALID_OTP', 'Invalid or expired verification challenge.');
const tokenHash = token => createHash('sha256').update(token).digest('hex');
const codeHash = (token, code) =>
  createHmac('sha256', env.OTP_PEPPER).update(token + ':' + code).digest('hex');

function eligible(token) {
  return {
    pendingTokenHash: tokenHash(token),
    demoMode: env.DEMO_MODE,
    expiresAt: { $gt: new Date() },
    attempts: { $lt: maxAttempts },
  };
}

async function currentUser(session) {
  const user = await User.findOne({
    _id: session.userId, authVersion: session.authVersion, isActive: true,
    ...(!env.DEMO_MODE && { isDemo: false }),
  }).select('_id name email role isDemo authVersion').lean();
  if (!user) throw invalid();
  return { ...user, id: String(user._id) };
}

async function emailCode(email, code) {
  const { SMTP_HOST: host, SMTP_PORT: port, SMTP_USER: user, SMTP_PASS: pass, SMTP_FROM: from } = env;
  if (!host || !from || Boolean(user) !== Boolean(pass)) throw new Error('SMTP unavailable');
  const { default: nodemailer } = await import('nodemailer');
  const transport = nodemailer.createTransport({
    host, port, secure: port === 465, requireTLS: true,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000,
  });
  await transport.sendMail({
    from, to: email, subject: 'Vento sign-in code',
    text: 'Your Vento code is ' + code + '. It expires in 5 minutes. Do not share this code.',
  });
}

export async function issueOtp(user, previousToken) {
  const pendingToken = randomBytes(32).toString('base64url');
  const code = randomInt(1_000_000).toString().padStart(6, '0');
  const now = Date.now();
  const challenge = {
    userId: user._id, authVersion: user.authVersion, demoMode: env.DEMO_MODE,
    pendingTokenHash: tokenHash(pendingToken), otpHash: codeHash(pendingToken, code),
    sentAt: new Date(now), expiresAt: new Date(now + lifetime),
  };

  if (previousToken) {
    // Only one resend can replace this token. Keep the existing attempt count.
    const result = await OtpSession.updateOne({
      ...eligible(previousToken), userId: user._id,
      sentAt: { $lte: new Date(Date.now() - cooldown) },
    }, { $set: challenge });
    if (!result.matchedCount) throw invalid();
  } else {
    await OtpSession.create(challenge);
  }

  const data = { pendingToken, expiresAt: challenge.expiresAt };
  if (env.DEMO_MODE) return { ...data, demoOtp: code };

  try {
    await emailCode(user.email, code);
    return data;
  } catch {
    await OtpSession.deleteOne({ pendingTokenHash: challenge.pendingTokenHash });
    throw new ApiError(503, 'OTP_UNAVAILABLE', 'Unable to send the code. Please sign in again later.');
  }
}

export async function resendOtp(pendingToken) {
  const session = await OtpSession.findOne(eligible(pendingToken)).select('userId authVersion sentAt').lean();
  if (!session) throw invalid();
  const wait = session.sentAt.getTime() + cooldown - Date.now();
  if (wait > 0) {
    throw new ApiError(429, 'OTP_COOLDOWN', 'Wait before requesting another code.', {
      retryAfter: Math.ceil(wait / 1000),
    });
  }
  return issueOtp(await currentUser(session), pendingToken);
}

export async function verifyOtp(pendingToken, otp) {
  const digest = codeHash(pendingToken, otp);
  // The successful match consumes the challenge even under concurrent requests.
  const session = await OtpSession.findOneAndDelete({ ...eligible(pendingToken), otpHash: digest })
    .select('userId authVersion').lean();
  if (!session) {
    await OtpSession.updateOne(
      { ...eligible(pendingToken), otpHash: { $ne: digest } },
      { $inc: { attempts: 1 } },
    );
    throw invalid();
  }
  return currentUser(session);
}
