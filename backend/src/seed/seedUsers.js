import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { hashPassword, matchesPassword, needsRehash } from '../services/password.js';

// Public sandbox fixtures from agents/credentials.md. Hash before persistence.
export const demoUsers = env.DEMO_MODE ? [
  { name: 'Demo Customer', role: 'CUSTOMER', email: 'customer@vento.demo', password: 'VentoCust@2026' },
  { name: 'Demo Staff', role: 'STAFF', email: 'staff@vento.demo', password: 'VentoStaff@2026' },
  { name: 'Demo Admin', role: 'ADMIN', email: 'admin@vento.demo', password: 'VentoAdmin@2026' },
].map(user => ({ ...user, isActive: true, isDemo: true })) : [];

export async function seedUsers() {
  if (!env.DEMO_MODE) return 0;
  await User.init();
  for (const { password, ...profile } of demoUsers) {
    const existing = await User.findOne({ email: profile.email }).select('name role isActive isDemo passwordHash').lean();
    if (existing && !existing.isDemo) throw new Error('Cannot replace a non-demo account.');
    if (existing && existing.role === profile.role && existing.name === profile.name
      && existing.isActive && !needsRehash(existing.passwordHash) && await matchesPassword(password, existing.passwordHash)) continue;

    await User.updateOne(
      { email: profile.email, isDemo: true },
      {
        $set: { ...profile, passwordHash: await hashPassword(password) },
        $inc: { authVersion: 1 },
      },
      { upsert: true, runValidators: true },
    );
  }
  return demoUsers.length;
}
