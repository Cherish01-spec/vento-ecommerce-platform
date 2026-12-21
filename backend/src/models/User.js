import mongoose from 'mongoose';

export const roles = ['CUSTOMER', 'STAFF', 'ADMIN'];

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: roles, required: true, default: 'CUSTOMER' },
  isActive: { type: Boolean, default: true },
  isDemo: { type: Boolean, default: false },
  authVersion: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

export const User = mongoose.model('User', userSchema);
