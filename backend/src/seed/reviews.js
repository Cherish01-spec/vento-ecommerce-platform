import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';

const reviewerProfiles = [
  { name: 'Aarav Sharma', email: 'aarav.reviewer@reviews.vento.local', location: 'Bengaluru, Karnataka' },
  { name: 'Priya Nair', email: 'priya.reviewer@reviews.vento.local', location: 'Kochi, Kerala' },
  { name: 'Rohan Mehta', email: 'rohan.reviewer@reviews.vento.local', location: 'Mumbai, Maharashtra' },
  { name: 'Ananya Iyer', email: 'ananya.reviewer@reviews.vento.local', location: 'Chennai, Tamil Nadu' },
  { name: 'Kabir Verma', email: 'kabir.reviewer@reviews.vento.local', location: 'Gurugram, Haryana' },
];

const templatesByGroup = {
  electronics: [
    { rating: 5, title: 'Reliable daily performer', body: (t) => `${t} works seamlessly right out of the box. Build quality feels solid and responsive.` },
    { rating: 5, title: 'Clean finish and great value', body: (t) => `Really impressed with ${t}. Performs consistently and matches the studio specifications.` },
    { rating: 4, title: 'Solid build, easy setup', body: (t) => `Using ${t} for my daily desk setup. Setup took under a minute and the finish looks sharp.` },
    { rating: 4, title: 'Thoughtful hardware details', body: (t) => `${t} handles everyday workflows well without clutter. Would happily recommend to others.` },
    { rating: 3, title: 'Good overall, minor nitpicks', body: (t) => `${t} gets the job done reliably, though I wish the included accessories were slightly longer.` },
  ],
  apparel: [
    { rating: 5, title: 'Comfortable fit and fabric', body: (t) => `${t} fits true to size and feels breathable all day. Stitching and seams look very clean.` },
    { rating: 5, title: 'Sharp colour and drape', body: (t) => `Ordered ${t} for weekend wear and the texture looks even better in person.` },
    { rating: 4, title: 'Great everyday staple', body: (t) => `${t} holds its shape nicely after washing. Comfortable cut without feeling too loose.` },
    { rating: 4, title: 'Nice material weight', body: (t) => `${t} strikes a good balance between lightweight comfort and structure.` },
    { rating: 3, title: 'Decent fit, slightly snug', body: (t) => `${t} looks great overall; consider sizing up if you prefer a more relaxed layer.` },
  ],
  home: [
    { rating: 5, title: 'Clean modern addition', body: (t) => `${t} blends right into our living space. Materials feel sturdy and well finished.` },
    { rating: 5, title: 'Practical and well crafted', body: (t) => `Using ${t} every day at home and it feels built to last. Very easy to clean and maintain.` },
    { rating: 4, title: 'Sturdy everyday piece', body: (t) => `${t} arrived well packed with zero scuffs. Proportions are practical for compact rooms.` },
    { rating: 4, title: 'Minimalist look', body: (t) => `${t} adds a subtle design touch while staying super functional.` },
    { rating: 3, title: 'Functional and simple', body: (t) => `${t} works as described. Slightly lighter than expected, but steady on flat surfaces.` },
  ],
  accessories: [
    { rating: 5, title: 'Well balanced and durable', body: (t) => `${t} feels great in hand with crisp detailing and zero rough edges.` },
    { rating: 5, title: 'Ready for daily carry', body: (t) => `Took ${t} out right away—sturdy construction and a clean finish that stands out.` },
    { rating: 4, title: 'Great craftsmanship', body: (t) => `${t} matches the photos closely and feels comfortable during extended use.` },
    { rating: 4, title: 'Dependable everyday pick', body: (t) => `${t} delivers solid quality for the price point and packs easily.` },
    { rating: 3, title: 'Solid starter option', body: (t) => `${t} performs reliably for casual sessions, with a clean, understated look.` },
  ],
};

function hashText(input) {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export async function seedReviews({ includeDemoDeliveredOrder = false } = {}) {
  const reviewers = [];
  for (const profile of reviewerProfiles) {
    const user = await User.findOneAndUpdate(
      { email: profile.email },
      {
        $setOnInsert: {
          name: profile.name,
          email: profile.email,
          passwordHash: 'seeded-reviewer-disabled-login',
          role: 'CUSTOMER',
          isActive: true,
          isDemo: false,
        },
      },
      { upsert: true, returnDocument: 'after' },
    );
    reviewers.push(user);
  }

  const [categories, products, variants] = await Promise.all([
    Category.find().select('_id slug parentId').lean(),
    Product.find({ isActive: true }).select('_id title slug categoryId').lean(),
    ProductVariant.find({ isActive: true }).select('productId attributes').lean(),
  ]);
  const catById = new Map(categories.map(c => [String(c._id), c]));
  const variantsByProduct = new Map();
  for (const v of variants) {
    const k = String(v.productId);
    if (!variantsByProduct.has(k)) variantsByProduct.set(k, []);
    variantsByProduct.get(k).push(v);
  }

  function formatAttrs(attrs) {
    if (!attrs || typeof attrs !== 'object') return 'Standard Edition';
    const parts = Object.entries(attrs)
      .filter(([, val]) => val != null && String(val).trim() !== '')
      .map(([k, val]) => `${k[0].toUpperCase() + k.slice(1).replaceAll(/[_-]/g, ' ')} ${val}`);
    return parts.join(' • ') || 'Standard Edition';
  }

  function groupFor(categoryId) {
    let node = catById.get(String(categoryId));
    while (node?.parentId) node = catById.get(String(node.parentId));
    return templatesByGroup[node?.slug] ? node.slug : 'accessories';
  }

  const ops = [];

  for (const product of products) {
    const seed = hashText(product.slug);
    const group = templatesByGroup[groupFor(product.categoryId)];
    const prodVariants = variantsByProduct.get(String(product._id)) ?? [];
    const reviewCount = 3 + (seed % 2); // 3 or 4 seeded reviews per product

    for (let slot = 0; slot < reviewCount; slot += 1) {
      const reviewerIdx = (seed + slot) % reviewers.length;
      const reviewer = reviewers[reviewerIdx];
      const location = reviewerProfiles[reviewerIdx].location;
      const tpl = group[(seed + slot * 2) % group.length];
      const chosenVariant = prodVariants.length ? prodVariants[(seed + slot) % prodVariants.length] : null;
      const variantLabel = formatAttrs(chosenVariant?.attributes);
      const helpfulCount = 6 + ((seed + slot * 7) % 22);
      const notHelpfulCount = (seed + slot) % 5;

      ops.push({
        updateOne: {
          filter: { userId: reviewer._id, productId: product._id },
          update: {
            $setOnInsert: {
              userId: reviewer._id,
              productId: product._id,
              orderId: new mongoose.Types.ObjectId(),
              authorName: reviewer.name,
              rating: tpl.rating,
              title: tpl.title,
              body: tpl.body(product.title),
              helpfulCount,
              notHelpfulCount,
              isVerifiedPurchase: true,
            },
            $set: {
              authorLocation: location,
              variantLabel,
            },
          },
          upsert: true,
        },
      });
    }
  }

  if (ops.length) {
    await Review.bulkWrite(ops, { ordered: false });
  }

  // Ensure seeded baseline reviews that existed before helpful counts get realistic helpful votes.
  const seededUserIds = reviewers.map(r => r._id);
  const missingHelpful = await Review.find({
    userId: { $in: seededUserIds },
    helpfulCount: { $in: [null, 0] },
    'votes.0': { $exists: false },
  }).select('_id productId rating').lean();
  if (missingHelpful.length) {
    await Review.bulkWrite(missingHelpful.map((rev, idx) => ({
      updateOne: {
        filter: { _id: rev._id },
        update: {
          $set: {
            helpfulCount: 6 + ((idx * 5 + rev.rating * 3) % 20),
            notHelpfulCount: idx % 4,
          },
        },
      },
    })));
  }

  const stats = await Review.aggregate([
    { $match: { isVerifiedPurchase: true } },
    { $group: { _id: '$productId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  if (stats.length) {
    await Product.bulkWrite(stats.map(row => ({
      updateOne: {
        filter: { _id: row._id },
        update: {
          $set: {
            ratingAvg: Math.round(row.avg * 100) / 100,
            ratingCount: row.count,
          },
        },
      },
    })));
  }

  if (includeDemoDeliveredOrder) {
    const demoCustomer = await User.findOne({ email: 'customer@vento.demo', isDemo: true }).lean();
    if (demoCustomer) {
      const existingDelivered = await Order.countDocuments({
        userId: demoCustomer._id,
        orderStatus: 'DELIVERED',
      });
      if (existingDelivered === 0) {
        const sampleSlugs = ['willow-cricket-bat', 'air-wireless-headphones'];
        const sampleProducts = await Product.find({ slug: { $in: sampleSlugs }, isActive: true }).lean();
        if (sampleProducts.length) {
          const sampleVariants = await ProductVariant.find({
            productId: { $in: sampleProducts.map(p => p._id) },
            isActive: true,
          }).lean();
          const variantByProd = new Map();
          for (const v of sampleVariants) {
            const k = String(v.productId);
            if (!variantByProd.has(k)) variantByProd.set(k, v);
          }
          const items = sampleProducts
            .map(p => {
              const v = variantByProd.get(String(p._id));
              if (!v) return null;
              const unitPriceCents = v.currency === 'inr' ? v.priceCents : v.priceCents * 85;
              return {
                productId: p._id,
                variantId: v._id,
                sku: v.sku,
                title: p.title,
                attributes: v.attributes,
                quantity: 1,
                unitPriceCents,
              };
            })
            .filter(Boolean);

          if (items.length) {
            const subtotalCents = items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
            await Order.create({
              orderNumber: 'VNT-DEMO-' + randomUUID().slice(0, 8).toUpperCase(),
              userId: demoCustomer._id,
              items,
              cartVersion: 0,
              currency: 'inr',
              subtotalCents,
              discountCents: 0,
              shippingCents: 0,
              taxCents: 0,
              totalCents: subtotalCents,
              shippingAddressSnapshot: {
                label: 'Home',
                recipientName: 'Demo Customer',
                phone: '+91 98765 43210',
                line1: '42 Residency Road',
                city: 'Bengaluru',
                state: 'Karnataka',
                postalCode: '560025',
                country: 'IN',
              },
              paymentMethod: 'COD',
              paymentStatus: 'PAID',
              orderStatus: 'DELIVERED',
            });
          }
        }
      }
    }
  }

  return { seededProducts: products.length, totalVerifiedReviews: await Review.countDocuments({ isVerifiedPurchase: true }) };
}
