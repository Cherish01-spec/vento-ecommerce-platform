import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

export function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

// Run the same expensive comparison for unknown or disabled accounts.
const fallbackHash = bcrypt.hash(randomBytes(32).toString('hex'), 10);

export async function matchesPassword(password, hash) {
  return bcrypt.compare(password, hash ?? await fallbackHash);
}
