import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';

const departments = {
  electronics: ['Audio', 'Wearables', 'Charging'],
  apparel: ['Shirts', 'Footwear', 'Dresses'],
  home: ['Lighting', 'Decor', 'Kitchen'],
  accessories: ['Bags', 'Eyewear', 'Watches'],
};

// SKU suffixes are stable even if the order of options changes.
function option(suffix, attributes, priceCents, stockQty, compareAtCents) {
  return { suffix, attributes, priceCents, stockQty, compareAtCents };
}

function product(category, code, title, description, imagePath, views, options) {
  const slug = title.toLowerCase().replaceAll(' ', '-');
  // Remote demo photography from the DummyJSON product catalog.
  const images = Array.from({ length: views }, (_, i) =>
    'https://cdn.dummyjson.com/product-images/' + imagePath + '/' + (i + 1) + '.webp');
  return {
    category, title, slug, description,
    variants: options.map(({ suffix, ...fields }) => ({
      sku: 'VNT-' + code + '-' + suffix, images, ...fields,
    })),
  };
}

export const catalog = [
  product('audio', 'AIR', 'Air Wireless Headphones',
    'Over-ear wireless headphones with mesh cushions and active noise cancellation.',
    'mobile-accessories/apple-airpods-max-silver', 1, [
      option('SLV', { color: 'Silver' }, 14900, 18, 17900),
      option('BLK', { color: 'Black' }, 15900, 2),
      option('BLU', { color: 'Blue' }, 13900, 0, 17900),
    ]),
  product('audio', 'ECHO', 'Echo Mini Speaker',
    'Compact wireless speaker with room-filling audio and touch controls.',
    'mobile-accessories/apple-homepod-mini-cosmic-grey', 1, [
      option('GRY', { color: 'Graphite' }, 6900, 8),
      option('WHT', { color: 'White' }, 6900, 3),
    ]),
  product('wearables', 'PULSE', 'Pulse Smartwatch',
    'Daily activity tracking, heart rate monitoring and a swim-ready band.',
    'mobile-accessories/apple-watch-series-4-gold', 3, [
      option('GLD40', { color: 'Gold', size: '40 mm' }, 11900, 5, 13900),
      option('BLK40', { color: 'Black', size: '40 mm' }, 11900, 0),
      option('BLK44', { color: 'Black', size: '44 mm' }, 13400, 1),
    ]),
  product('charging', 'DOCK', 'Dock Wireless Charger',
    'A slim charging pad with a non-slip base and USB-C power input.',
    'mobile-accessories/apple-airpower-wireless-charger', 1, [
      option('10W', { power: '10 W' }, 2499, 14),
      option('15W', { power: '15 W' }, 3199, 2, 3999),
    ]),
  product('shirts', 'RIDGE', 'Ridge Check Shirt',
    'Brushed cotton flannel with a button front and relaxed fit.',
    'mens-shirts/blue-&-black-check-shirt', 4, [
      option('NVY-S', { color: 'Navy', size: 'S' }, 4900, 0),
      option('NVY-M', { color: 'Navy', size: 'M' }, 4900, 12),
      option('BLK-L', { color: 'Black', size: 'L' }, 5200, 2),
      option('BLK-XL', { color: 'Black', size: 'XL' }, 5200, 7),
    ]),
  product('shirts', 'COAST', 'Coast Summer Shirt',
    'Lightweight short sleeves with a straight hem for warm days.',
    'mens-shirts/man-short-sleeve-shirt', 4, [
      option('S', { size: 'S', fit: 'Regular' }, 3400, 3, 4200),
      option('M', { size: 'M', fit: 'Regular' }, 3400, 9, 4200),
      option('L', { size: 'L', fit: 'Relaxed' }, 3600, 14),
    ]),
  product('footwear', 'PACE', 'Pace Running Shoes',
    'Cushioned running sneakers with breathable mesh uppers and a rubber outsole.',
    'mens-shoes/sports-sneakers-off-white-red', 4, [
      option('40', { size: 'EU 40', color: 'Cream' }, 8900, 2),
      option('41', { size: 'EU 41', color: 'Cream' }, 8900, 10),
      option('42', { size: 'EU 42', color: 'Cream' }, 8900, 0),
    ]),
  product('dresses', 'MIST', 'Mist Midi Dress',
    'Soft drape and a defined waist in a comfortable everyday midi dress.',
    'tops/gray-dress', 4, [
      option('S', { size: 'S' }, 6900, 0),
      option('M', { size: 'M' }, 6900, 0),
      option('L', { size: 'L' }, 6900, 0),
    ]),
  product('lighting', 'HALO', 'Halo Table Lamp',
    'A reading lamp with a diffused shade and selectable light temperature.',
    'home-decoration/table-lamp', 1, [
      option('27K', { temperature: '2700 K' }, 5499, 6, 6499),
      option('40K', { temperature: '4000 K' }, 5499, 1),
    ]),
  product('decor', 'GROVE', 'Grove Planter',
    'A ceramic plant pot with a drainage tray for indoor herbs and succulents.',
    'home-decoration/plant-pot', 4, [
      option('12', { diameter: '12 cm' }, 1800, 8),
      option('18', { diameter: '18 cm' }, 2600, 3),
      option('24', { diameter: '24 cm' }, 3600, 0),
    ]),
  product('kitchen', 'CAMP', 'Camp Travel Cup',
    'Lightweight aluminium cup with a matte finish and a wide handle.',
    'kitchen-accessories/black-aluminium-cup', 2, [
      option('300', { capacity: '300 ml', color: 'Black' }, 1299, 20),
      option('450', { capacity: '450 ml', color: 'Black' }, 1699, 6),
    ]),
  product('kitchen', 'BOARD', 'Grain Cutting Board',
    'A reversible wood chopping board with rounded edges for daily food prep.',
    'kitchen-accessories/chopping-board', 1, [
      option('SM', { size: '30 cm' }, 2600, 2),
      option('LG', { size: '45 cm' }, 3900, 7),
    ]),
  product('bags', 'DAY', 'Day Backpack',
    'A compact everyday backpack with adjustable straps and a front zip pocket.',
    'womens-bags/white-faux-leather-backpack', 3, [
      option('WHT16', { color: 'White', capacity: '16 L' }, 5900, 8),
      option('LIL16', { color: 'Lilac', capacity: '16 L' }, 5900, 1),
      option('LIL20', { color: 'Lilac', capacity: '20 L' }, 6900, 0),
    ]),
  product('bags', 'CITY', 'City Shoulder Bag',
    'A structured shoulder bag with a lined interior and zip closure.',
    'womens-bags/women-handbag-black', 3, [
      option('BLK', { color: 'Black' }, 7499, 11, 9499),
      option('TAN', { color: 'Tan' }, 7999, 0),
    ]),
  product('eyewear', 'SOL', 'Sol Sunglasses',
    'Lightweight frames with UV protection and a matching hard case.',
    'sunglasses/black-sun-glasses', 3, [
      option('STD', { lens: 'Standard' }, 3999, 12),
      option('POL', { lens: 'Polarized' }, 5499, 3),
    ]),
  product('watches', 'HOUR', 'Hour Leather Watch',
    'An analog quartz watch with a leather strap and brushed steel case.',
    'mens-watches/brown-leather-belt-watch', 3, [
      option('38', { size: '38 mm', color: 'Brown' }, 9900, 5),
      option('42', { size: '42 mm', color: 'Brown' }, 10900, 1),
    ]),
];

function templatesFor(category) {
  const options = new Map();
  for (const product of catalog.filter(item => item.category === category)) {
    for (const { attributes } of product.variants) {
      for (const [key, value] of Object.entries(attributes)) {
        if (!options.has(key)) options.set(key, new Set());
        options.get(key).add(value);
      }
    }
  }
  return [...options].map(([key, values]) => ({
    key, label: key[0].toUpperCase() + key.slice(1), values: [...values],
  }));
}

// Validate documents before insertion and leave existing prices, reservations and edits intact.
async function ensure(Model, filter, fields) {
  const existing = await Model.findOne(filter);
  if (existing) return existing;
  return Model.create({ ...filter, ...fields });
}

export async function seedCatalog() {
  const categories = new Map();
  for (const [slug, children] of Object.entries(departments)) {
    const root = await ensure(Category, { slug }, { name: slug[0].toUpperCase() + slug.slice(1) });
    for (const name of children) {
      const key = name.toLowerCase();
      const child = await ensure(Category, { slug: key }, {
        name, parentId: root._id, attributeTemplates: templatesFor(key),
      });
      if (!child.parentId?.equals(root._id)) throw new Error('Conflicting category: ' + key);
      categories.set(key, child);
    }
  }

  for (const { category, variants, ...fields } of catalog) {
    const categoryId = categories.get(category)._id;
    const item = await ensure(Product, { slug: fields.slug }, {
      ...fields, categoryId, tags: [category, fields.slug.split('-')[0]],
    });
    if (!item.categoryId.equals(categoryId) || item.brand !== 'Vento') {
      throw new Error('Conflicting product: ' + fields.slug);
    }
    for (const variant of variants) {
      const sku = await ensure(ProductVariant, { sku: variant.sku }, { ...variant, productId: item._id });
      if (!sku.productId.equals(item._id)) throw new Error('Conflicting SKU: ' + sku.sku);
    }
  }
}
