import { connectDb, disconnectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { demoUsers, seedUsers } from './seedUsers.js';
import { catalog, seedCatalog } from './catalog.js';
import { seedReviews } from './reviews.js';
import { Coupon } from '../models/Coupon.js';

const coupons = [
  { code: 'WELCOME10', type: 'PERCENT', percent: 10, maxDiscountCents: 212500, perUserLimit: 1 },
  { code: 'SAVE500', type: 'FIXED', valueCents: 42500, minSubtotalCents: 212500, maxUses: 500 },
];

const catalogOnly = process.argv.includes('--catalog-only');
const couponsOnly = process.argv.includes('--coupons-only');
const reviewsOnly = process.argv.includes('--reviews-only');
const includeCatalog = !couponsOnly && !reviewsOnly && (catalogOnly || env.DEMO_MODE);
const includeCoupons = !catalogOnly && !reviewsOnly && env.DEMO_MODE;
const includeUsers = !catalogOnly && !couponsOnly && !reviewsOnly && env.DEMO_MODE;
const includeReviews = !couponsOnly && (reviewsOnly || catalogOnly || env.DEMO_MODE);
const summary = catalog.length + ' products, ' + catalog.flatMap(p => p.variants).length + ' variants';

if ((!includeCatalog && !includeCoupons && !includeReviews) || process.argv.includes('--preview')) {
  console.info('Seed preview: ' + (includeUsers ? demoUsers.length : 0) + ' demo accounts. '
    + (includeCatalog ? summary + '. ' : '') + (includeCoupons ? coupons.length + ' coupons. ' : '')
    + (includeReviews ? 'reviews enabled. ' : '')
    + 'No database writes.');
} else {
  try {
    if (!env.MONGODB_URI) throw new Error('Missing database URI');
    await connectDb();
    if (includeUsers) console.info('Seeded ' + await seedUsers() + ' demo accounts.');
    if (includeCatalog) {
      await seedCatalog();
      console.info('Catalog ready: ' + summary + '.');
    }
    if (includeReviews) {
      const reviewSummary = await seedReviews({ includeDemoDeliveredOrder: env.DEMO_MODE });
      console.info('Reviews ready: ' + reviewSummary.totalVerifiedReviews + ' verified reviews across '
        + reviewSummary.seededProducts + ' products.');
    }
    if (includeCoupons) {
      for (const fields of coupons) {
        const coupon = new Coupon(fields);
        await coupon.validate();
        await Coupon.updateOne({ code: fields.code }, { $setOnInsert: coupon.toObject() },
          { upsert: true, timestamps: false });
      }
      console.info('Sample coupons ready: ' + coupons.map(item => item.code).join(', '));
    }
  } catch (error) {
    console.error('Seed failed:', error.code ?? error.name);
    process.exitCode = 1;
  } finally {
    await disconnectDb();
  }
}
