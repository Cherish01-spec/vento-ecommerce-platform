import { demoUsers } from './seedUsers.js';

// Phase 2 will upsert demo users once the User model and password service exist.
console.info('Seed preview: ' + demoUsers.length + ' demo accounts. No database writes.');
