import bcrypt from 'bcryptjs';

const cost = 10;
// Precomputed dummy digest keeps unknown-account checks comparable without cold-start hashing.
const fallbackHash = '$2b$10$eZJP/zTHhCEtohx5leVAUuYiwCpqMfoUhSh47xYx6c1Gy/yh1hia2';

export function hashPassword(password) {
  return bcrypt.hash(password, cost);
}

export function matchesPassword(password, hash) {
  return bcrypt.compare(password, hash ?? fallbackHash);
}

export function needsRehash(hash) {
  return bcrypt.getRounds(hash) !== cost;
}
