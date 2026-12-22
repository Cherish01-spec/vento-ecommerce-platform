import { Category } from '../models/Category.js';
import { collection } from './collection.js';
import { enrichProductMeta } from './productMeta.js';
import { Product } from '../models/Product.js';
import { ProductVariant } from '../models/ProductVariant.js';

const departments = {
  electronics: ['Audio', 'Wearables', 'Charging', 'Computing', 'Storage', 'Phones', 'Imaging', 'Displays'],
  apparel: ['Shirts', 'Footwear', 'Dresses', 'Outerwear'],
  home: ['Lighting', 'Decor', 'Kitchen', 'Furniture'],
  accessories: ['Bags', 'Eyewear', 'Watches', 'Jewellery', 'Carry', 'Sports'],
};

// Prices are integer paise. SKU suffixes are stable even when options move.
function option(suffix, attributes, priceCents, stockQty, compareAtCents) {
  return { suffix, attributes, priceCents, stockQty, compareAtCents, currency: 'inr' };
}

function product(category, code, title, description, imagePath, views, options) {
  const slug = title.toLowerCase().replaceAll(' ', '-');
  // Keep existing DummyJSON gallery paths and accept full demo image URLs.
  const images = imagePath.startsWith('https://') ? [imagePath] : Array.from({ length: views }, (_, i) =>
    'https://cdn.dummyjson.com/product-images/' + imagePath + '/' + (i + 1) + '.webp');
  return {
    category, title, slug, description,
    variants: options.map(({ suffix, ...fields }) => ({
      sku: 'VNT-' + code + '-' + suffix, images, ...fields,
    })),
  };
}

const designs = [
  product('audio', 'AIR', 'Air Wireless Headphones',
    'Over-ear wireless headphones with mesh cushions and active noise cancellation.',
    'mobile-accessories/apple-airpods-max-silver', 1, [
      option('SLV', { color: 'Silver' }, 1266500, 18, 1521500),
      option('BLK', { color: 'Black' }, 1351500, 2),
      option('BLU', { color: 'Blue' }, 1181500, 0, 1521500),
    ]),
  product('audio', 'ECHO', 'Echo Mini Speaker',
    'Compact wireless speaker with room-filling audio and touch controls.',
    'mobile-accessories/apple-homepod-mini-cosmic-grey', 1, [
      option('GRY', { color: 'Graphite' }, 586500, 8),
      option('WHT', { color: 'White' }, 586500, 3),
    ]),
  product('wearables', 'PULSE', 'Pulse Smartwatch',
    'Daily activity tracking, heart rate monitoring and a swim-ready band.',
    'mobile-accessories/apple-watch-series-4-gold', 3, [
      option('GLD40', { color: 'Gold', size: '40 mm' }, 1011500, 5, 1181500),
      option('BLK40', { color: 'Black', size: '40 mm' }, 1011500, 0),
      option('BLK44', { color: 'Black', size: '44 mm' }, 1139000, 1),
    ]),
  product('charging', 'DOCK', 'Dock Wireless Charger',
    'A slim charging pad with a non-slip base and USB-C power input.',
    'mobile-accessories/apple-airpower-wireless-charger', 1, [
      option('10W', { power: '10 W' }, 212415, 14),
      option('15W', { power: '15 W' }, 271915, 2, 339915),
    ]),
  product('shirts', 'RIDGE', 'Ridge Check Shirt',
    'Brushed cotton flannel with a button front and relaxed fit.',
    'mens-shirts/blue-&-black-check-shirt', 4, [
      option('NVY-S', { color: 'Navy', size: 'S' }, 416500, 0),
      option('NVY-M', { color: 'Navy', size: 'M' }, 416500, 12),
      option('BLK-L', { color: 'Black', size: 'L' }, 442000, 2),
      option('BLK-XL', { color: 'Black', size: 'XL' }, 442000, 7),
    ]),
  product('shirts', 'COAST', 'Coast Summer Shirt',
    'Lightweight short sleeves with a straight hem for warm days.',
    'mens-shirts/man-short-sleeve-shirt', 4, [
      option('S', { size: 'S', fit: 'Regular' }, 289000, 3, 357000),
      option('M', { size: 'M', fit: 'Regular' }, 289000, 9, 357000),
      option('L', { size: 'L', fit: 'Relaxed' }, 306000, 14),
    ]),
  product('footwear', 'PACE', 'Pace Running Shoes',
    'Cushioned running sneakers with breathable mesh uppers and a rubber outsole.',
    'mens-shoes/sports-sneakers-off-white-red', 4, [
      option('40', { size: 'EU 40', color: 'Cream' }, 756500, 2),
      option('41', { size: 'EU 41', color: 'Cream' }, 756500, 10),
      option('42', { size: 'EU 42', color: 'Cream' }, 756500, 0),
    ]),
  product('dresses', 'MIST', 'Mist Midi Dress',
    'Soft drape and a defined waist in a comfortable everyday midi dress.',
    'tops/gray-dress', 4, [
      option('S', { size: 'S' }, 586500, 0),
      option('M', { size: 'M' }, 586500, 0),
      option('L', { size: 'L' }, 586500, 0),
    ]),
  product('lighting', 'HALO', 'Halo Table Lamp',
    'A reading lamp with a diffused shade and selectable light temperature.',
    'home-decoration/table-lamp', 1, [
      option('27K', { temperature: '2700 K' }, 467415, 6, 552415),
      option('40K', { temperature: '4000 K' }, 467415, 1),
    ]),
  product('decor', 'GROVE', 'Grove Planter',
    'A ceramic plant pot with a drainage tray for indoor herbs and succulents.',
    'home-decoration/plant-pot', 4, [
      option('12', { diameter: '12 cm' }, 153000, 8),
      option('18', { diameter: '18 cm' }, 221000, 3),
      option('24', { diameter: '24 cm' }, 306000, 0),
    ]),
  product('kitchen', 'CAMP', 'Camp Travel Cup',
    'Lightweight aluminium cup with a matte finish and a wide handle.',
    'kitchen-accessories/black-aluminium-cup', 2, [
      option('300', { capacity: '300 ml', color: 'Black' }, 110415, 20),
      option('450', { capacity: '450 ml', color: 'Black' }, 144415, 6),
    ]),
  product('kitchen', 'BOARD', 'Grain Cutting Board',
    'A reversible wood chopping board with rounded edges for daily food prep.',
    'kitchen-accessories/chopping-board', 1, [
      option('SM', { size: '30 cm' }, 221000, 2),
      option('LG', { size: '45 cm' }, 331500, 7),
    ]),
  product('bags', 'DAY', 'Day Backpack',
    'A compact everyday backpack with adjustable straps and a front zip pocket.',
    'womens-bags/white-faux-leather-backpack', 3, [
      option('WHT16', { color: 'White', capacity: '16 L' }, 501500, 8),
      option('LIL16', { color: 'Lilac', capacity: '16 L' }, 501500, 1),
      option('LIL20', { color: 'Lilac', capacity: '20 L' }, 586500, 0),
    ]),
  product('bags', 'CITY', 'City Shoulder Bag',
    'A structured shoulder bag with a lined interior and zip closure.',
    'womens-bags/women-handbag-black', 3, [
      option('BLK', { color: 'Black' }, 637415, 11, 807415),
      option('TAN', { color: 'Tan' }, 679915, 0),
    ]),
  product('eyewear', 'SOL', 'Sol Sunglasses',
    'Lightweight frames with UV protection and a matching hard case.',
    'sunglasses/black-sun-glasses', 3, [
      option('STD', { lens: 'Standard' }, 339915, 12),
      option('POL', { lens: 'Polarized' }, 467415, 3),
    ]),
  product('watches', 'HOUR', 'Hour Leather Watch',
    'An analog quartz watch with a leather strap and brushed steel case.',
    'mens-watches/brown-leather-belt-watch', 3, [
      option('38', { size: '38 mm', color: 'Brown' }, 841500, 5),
      option('42', { size: '42 mm', color: 'Brown' }, 926500, 1),
    ]),
  ...collection.map(([category, title, photo, description, price, color, key, values]) => {
    const code = title.toUpperCase().replaceAll(' ', '-');
    const options = values.map((value, index) => {
      const suffix = value.toUpperCase().replace(/[^A-Z0-9]+/g, '-');
      const premium = ['capacity', 'memory', 'storage', 'width', 'power', 'pack'].includes(key);
      const amount = premium && index ? price + Math.ceil(price / 50000) * 10000 : price;
      const stock = (title.length * 3 + index * 7) % 23;
      const compare = title.length % 5 === 0 ? amount + Math.ceil(amount / 50000) * 10000 : undefined;
      return option(suffix, { color, [key]: value }, amount, stock, compare);
    });
    return product(category, code, title, description, photo, 1, options);
  }),
];

const finishes = {
  Silver: '#b9bec7', Black: '#292930', Blue: '#355eb2', Graphite: '#444953', White: '#f4f2ec',
  Gold: '#d9ac63', Navy: '#22365c', Cream: '#eedcc5', Lilac: '#b99dcc', Tan: '#ac6838',
  Brown: '#764739', Slate: '#55637c', Lime: '#a7c644', Violet: '#7362b5', Red: '#b52838',
  Green: '#2d735e', Yellow: '#efb12e', Ivory: '#fff5dc', Mint: '#86c8b9', Wine: '#812949',
  Sand: '#cbb69d', Purple: '#744394', Walnut: '#794831', Charcoal: '#353b42', Natural: '#dcb582',
  Steel: '#afb8c2', Clear: '#d6eff5', Plum: '#783956', Aqua: '#49bcca', Rose: '#dc8f79',
};

function studioOptions(product) {
  const { category, variants, slug } = product;
  const clothing = ['dresses', 'shirts', 'outerwear'].includes(category);
  const palette = {
    jewellery: ['Gold', 'Silver', 'Rose'], watches: ['Graphite', 'Gold', 'Silver'],
    kitchen: ['Mint', 'Graphite', 'Cream'], furniture: ['Tan', 'Green', 'Slate'],
    decor: ['Mint', 'Tan', 'Graphite'], bags: ['Lilac', 'Green', 'Tan'],
    footwear: ['Cream', 'Navy', 'Green'], eyewear: ['Gold', 'Black', 'Blue'],
  }[category] ?? (clothing ? ['Navy', 'Wine', 'Green'] : ['Graphite', 'Blue', 'White']);
  const colors = [...new Set([...variants.map(v => v.attributes.color).filter(Boolean), ...palette])].slice(0, 3);
  const configurations = new Map();
  function configuration({ color, ...options }) { return JSON.stringify(options); }
  for (const item of variants) configurations.set(configuration(item.attributes), item);
  if (clothing && !variants[0].attributes.fit) {
    for (const size of ['XS', 'S', 'M', 'L', 'XL', 'XXL']) {
      const key = JSON.stringify({ size });
      if (!configurations.has(key)) configurations.set(key, { ...variants[0], attributes: { size } });
    }
  }
  return colors.flatMap((color, position) => {
    const root = '/media/' + slug + '/' + color.toLowerCase();
    const images = Array.from({ length: 5 }, (_, i) => root + '-' + i + '.webp');
    return [...configurations].map(([key, template]) => {
      const existing = variants.find(item => (item.attributes.color ?? colors[0]) === color &&
        configuration(item.attributes) === key);
      const suffix = Object.values(JSON.parse(key)).join('-').toUpperCase().replace(/[^A-Z0-9]+/g, '-');
      return {
        ...(existing ?? template),
        ...(!existing && {
          sku: ['VNT', slug.toUpperCase(), color.toUpperCase(), suffix].filter(Boolean).join('-'),
          stockQty: 4 + (slug.length + position * 5) % 17,
        }),
        attributes: { ...template.attributes, color },
        modelKey: slug, finishHex: finishes[color], images,
        zoomImages: images.map(path => path.replace('.webp', '-hd.webp')),
      };
    });
  });
}

export const catalog = designs.map((product, index) => {
  const variants = studioOptions(product);
  return { ...product, ...enrichProductMeta({ ...product, variants }, index), variants };
});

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
      // Extend filters without losing custom values or editing existing inventory.
      for (const template of templatesFor(key)) {
        const current = child.attributeTemplates.find(t => t.key === template.key);
        if (!current) child.attributeTemplates.push(template);
        else for (const value of template.values) {
          if (!current.values.includes(value)) current.values.push(value);
        }
      }
      if (child.isModified('attributeTemplates')) await child.save();
      categories.set(key, child);
    }
  }

  const existing = new Map((await ProductVariant.find({
    sku: { $in: catalog.flatMap(product => product.variants.map(v => v.sku)) },
  })).map(item => [item.sku, item]));
  const writes = [];
  for (const { category, variants, ...fields } of catalog) {
    const categoryId = categories.get(category)._id;
    const item = await ensure(Product, { slug: fields.slug }, {
      ...fields, categoryId, tags: [category, fields.slug.split('-')[0]],
    });
    if (!item.highlights?.length) {
      item.set({
        highlights: fields.highlights,
        details: fields.details,
        serviceBadges: fields.serviceBadges,
        deliveryEstimateDays: fields.deliveryEstimateDays,
        ...(fields.dealBadge && !item.dealBadge && { dealBadge: fields.dealBadge }),
      });
      await item.save();
    }
    if (!item.categoryId.equals(categoryId) || item.brand !== 'Vento') {
      throw new Error('Conflicting product: ' + fields.slug);
    }
    for (const variant of variants) {
      const current = existing.get(variant.sku);
      if (current && !current.productId.equals(item._id)) throw new Error('Conflicting SKU: ' + current.sku);
      const next = new ProductVariant({ ...variant, productId: item._id });
      await next.validate();
      if (!current) {
        writes.push({ insertOne: { document: next } });
      } else if (!current.modelKey && current.images[0] === designs.find(d => d.slug === fields.slug)
        .variants.find(v => v.sku === variant.sku)?.images[0]) {
        // Upgrade original demo photography only. Never reset live stock, prices or reservations.
        const { images, zoomImages, modelKey, finishHex } = variant;
        const attributes = Object.fromEntries(current.attributes);
        attributes.color ??= variant.attributes.color;
        current.attributes = attributes;
        await current.validate();
        writes.push({ updateOne: {
          filter: { _id: current._id, sku: variant.sku, modelKey: { $exists: false } },
          update: { $set: { images, zoomImages, modelKey, finishHex, attributes, attributeKey: current.attributeKey } },
        } });
      }
    }
  }
  if (writes.length) await ProductVariant.bulkWrite(writes);
}
