import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';

// Decorate lean order responses only. Keep purchase snapshots and amounts intact.
export async function addOrderMedia(orders) {
  const items = orders.flatMap(order => order.items ?? []);
  if (!items.length) return;
  const [products, variants] = await Promise.all([
    Product.find({ _id: { $in: items.map(item => item.productId) }, isActive: true })
      .select('slug').lean(),
    ProductVariant.find({ _id: { $in: items.map(item => item.variantId) }, isActive: true })
      .select({ productId: 1, images: { $slice: 1 } }).lean(),
  ]);
  const slugs = new Map(products.map(product => [String(product._id), product.slug]));
  const photos = new Map(variants.map(variant => [String(variant._id), variant]));
  for (const item of items) {
    const slug = slugs.get(String(item.productId));
    if (!slug) continue;
    item.slug ??= slug;
    const variant = photos.get(String(item.variantId));
    if (variant && String(variant.productId) === String(item.productId)) item.image ??= variant.images?.[0];
  }
}
