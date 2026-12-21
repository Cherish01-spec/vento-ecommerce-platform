import { connectDb, disconnectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { demoUsers, seedUsers } from './seedUsers.js';
import { catalog, seedCatalog } from './catalog.js';

const catalogOnly = process.argv.includes('--catalog-only');
const includeCatalog = catalogOnly || env.DEMO_MODE;
const summary = catalog.length + ' products, ' + catalog.flatMap(p => p.variants).length + ' variants';

if (!includeCatalog || process.argv.includes('--preview')) {
  console.info('Seed preview: ' + (catalogOnly ? 0 : demoUsers.length) + ' demo accounts. '
    + (includeCatalog ? summary + '. ' : '') + 'No database writes.');
} else {
  try {
    if (!env.MONGODB_URI) throw new Error('Missing database URI');
    await connectDb();
    if (!catalogOnly) console.info('Seeded ' + await seedUsers() + ' demo accounts.');
    await seedCatalog();
    console.info('Catalog ready: ' + summary + '.');
  } catch (error) {
    console.error('Seed failed:', error.code ?? error.name);
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
}
