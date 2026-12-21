import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'User' },
  authVersion: { type: Number, required: true },
  pendingTokenHash: { type: String, required: true, unique: true, select: false },
  otpHash: { type: String, required: true, select: false },
  attempts: { type: Number, default: 0, min: 0 },
  sentAt: { type: Date, required: true },
  demoMode: { type: Boolean, required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}, { collection: 'otp_sessions' });

export const OtpSession = mongoose.model('OtpSession', otpSchema);
