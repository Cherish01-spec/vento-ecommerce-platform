import { env } from '../config/env.js';

// Public sandbox fixtures from agents/credentials.md. Hash before persistence.
export const demoUsers = env.DEMO_MODE ? [
  { name: 'Demo Customer', role: 'CUSTOMER', email: 'customer@vento.demo', password: 'VentoCust@2026' },
  { name: 'Demo Staff', role: 'STAFF', email: 'staff@vento.demo', password: 'VentoStaff@2026' },
  { name: 'Demo Admin', role: 'ADMIN', email: 'admin@vento.demo', password: 'VentoAdmin@2026' },
].map(user => ({ ...user, isActive: true, isDemo: true })) : [];
