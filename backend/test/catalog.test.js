import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Types } from 'mongoose';
import { Category } from '../src/models/Category.js';
import { Product } from '../src/models/Product.js';
import { ProductVariant } from '../src/models/ProductVariant.js';
import { catalog } from '../src/seed/catalog.js';

test('catalog models validate integer cents, inventory bounds and canonical option keys', async () => {
  const fields = { productId: new Types.ObjectId(), sku: 'vnt-test', stockQty: 5, priceCents: 2499 };
  for (const invalid of [
    { priceCents: 0 }, { priceCents: 12.34 }, { priceCents: -1 }, { priceCents: Number.MAX_SAFE_INTEGER + 1 },
    { compareAtCents: 2499.5 }, { compareAtCents: 1000 }, { stockQty: -1 },
    { reservedQty: 6 }, { reservedQty: -1 }, { stockQty: 2.5 }, { lowStockThreshold: -1 },
  ]) {
    await assert.rejects(new ProductVariant({ ...fields, ...invalid }).validate(), { name: 'ValidationError' });
  }
  const a = new ProductVariant({ ...fields, attributes: { size: 'L', color: 'Blue' } });
  const b = new ProductVariant({ ...fields, attributes: { color: ' BLUE ', size: 'l' } });
  await Promise.all([a.validate(), b.validate()]);
  assert.equal(a.attributeKey, b.attributeKey);
  const self = new Category({ name: 'Cycle', slug: 'cycle' });
  self.parentId = self._id;
  await assert.rejects(self.validate(), { name: 'ValidationError' });
});

test('every seed product and SKU validates and option combinations are unique', async () => {
  const skus = new Set();
  for (const { variants, ...fields } of catalog) {
    const product = new Product({ ...fields, categoryId: new Types.ObjectId() });
    await product.validate();
    assert.ok(variants.length > 1);
    const options = new Set();
    for (const item of variants) {
      const variant = new ProductVariant({ ...item, productId: product._id });
      await variant.validate();
      assert.ok(variant.images.length);
      assert.ok(!options.has(variant.attributeKey));
      assert.ok(!skus.has(variant.sku));
      options.add(variant.attributeKey);
      skus.add(variant.sku);
    }
  }
});

// Read-only smoke checks against a running, freshly seeded demo catalog.
const base = process.env.TEST_CATALOG_URL;
async function get(path, expected = 200) {
  const response = await fetch(new URL('/api/' + path, base), { signal: AbortSignal.timeout(10_000) });
  assert.equal(response.status, expected, path);
  const result = await response.json();
  assert.equal(result.ok, expected === 200);
  if (expected !== 200) assert.ok(result.error.code);
  return result.data;
}

describe('Public catalog API', { skip: !base && 'Set TEST_CATALOG_URL to the demo server origin' }, () => {
  test('department trees include template values and parent filtering includes descendants', async () => {
    const { categories } = await get('categories');
    const electronics = categories.find(c => c.slug === 'electronics');
    const audio = electronics.children.find(c => c.slug === 'audio');
    assert.equal(audio.parentId, electronics._id);
    assert.ok(audio.attributeTemplates.some(t => t.key === 'color' && t.values.includes('Silver')));
    const byParent = await get('products?category=electronics&brand=vento');
    const byChild = await get('products?category=' + audio._id);
    assert.ok(byParent.total > byChild.total && byChild.total >= 2);
    assert.ok(byChild.products.every(item => item.categoryId === audio._id));
    assert.equal((await get('products?category=unknown')).total, 0);
  });

  test('search, price order, pagination and stock states', async () => {
    const first = await get('products?sort=price_asc');
    const second = await get('products?sort=price_asc&page=2');
    const items = [...first.products, ...second.products];
    assert.equal(first.totalPages, 2);
    assert.equal(first.total, catalog.length);
    assert.equal(new Set(items.map(item => item._id)).size, first.total);
    assert.ok(items.every((item, i) => !i || item.minPriceCents >= items[i - 1].minPriceCents));
    const descending = await get('products?sort=price_desc');
    assert.equal(descending.products[0].minPriceCents, items.at(-1).minPriceCents);
    const variants = items.flatMap(item => item.variants);
    assert.equal(variants.length, catalog.flatMap(item => item.variants).length);
    assert.ok(variants.every(v => Number.isSafeInteger(v.priceCents) && v.priceCents > 0
      && (v.compareAtCents == null || Number.isSafeInteger(v.compareAtCents))));
    assert.deepEqual(new Set(variants.map(v => v.stockStatus)), new Set(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']));
    const search = await get('products?q=cancellation');
    assert.equal(search.products[0].slug, 'air-wireless-headphones');
    assert.equal((await get('products?brand=Unknown')).total, 0);
    assert.equal((await get('products?sort=rating&page=999')).products.length, 0);
  });

  test('all conditions must match the same SKU, including stock and inclusive price limits', async () => {
    const filters = 'products?category=wearables&attrs=color:Black,size:40%20mm';
    assert.equal((await get(filters + '&inStock=true')).total, 0);
    assert.equal((await get(filters + '&inStock=false')).total, 1);
    assert.equal((await get('products?category=shirts&attrs=color:Navy,size:L')).total, 0);
    const attrs = encodeURIComponent(JSON.stringify({ color: ['Black', 'Silver'] }));
    const results = await get('products?category=audio&minPrice=14900&maxPrice=14900&attrs=' + attrs);
    assert.equal(results.total, 1);
    assert.deepEqual(results.products[0].variants.map(v => v.sku), ['VNT-AIR-SLV']);
  });

  test('slug detail and paged verified reviews', async () => {
    const { product } = await get('products/pulse-smartwatch');
    assert.equal(product.variants.length, 3);
    const { reviews } = await get('products/' + product._id + '/reviews');
    assert.ok(Array.isArray(reviews));
    assert.ok(reviews.every(r => r.isVerifiedPurchase && !r.userId && !r.orderId));
    await get('products/missing-product', 404);
    await get('products/000000000000000000000000/reviews', 404);
    await get('products/bad-id/reviews', 400);
  });

  test('bad prices, pagination, attributes and unsupported filters return 400', async () => {
    for (const query of [
      'minPrice=-1', 'maxPrice=-1', 'maxPrice=12.50', 'minPrice=500&maxPrice=499',
      'page=0', 'page=-2', 'page=1.5', 'page=abc', 'page=1&page=2', 'minPrice=9007199254740992',
      'attrs=bad', 'attrs=invalid.key:red', 'attrs=%7B', 'attrs=color:', 'attrs=%7B%22color%22%3A1%7D',
      'inStock=yes', 'sort=unsupported', 'unknown=x',
    ]) await get('products?' + query, 400);
  });
});
