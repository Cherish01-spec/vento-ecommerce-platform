// Existing API keys ending in Cents carry integer paise. Untagged catalog
// prices and coupons predate INR. One old cent is exactly 85 paise.
export const legacyRate = 85;

export function legacyPaise(value) {
  const paise = value * legacyRate;
  if (!Number.isSafeInteger(paise)) throw new RangeError('Amount exceeds the supported range.');
  return paise;
}

const amounts = [
  'priceCents', 'compareAtCents', 'valueCents', 'minSubtotalCents', 'maxDiscountCents',
  'subtotalCents', 'discountCents', 'shippingCents', 'taxCents', 'totalCents', 'unitPriceCents',
];

// Only include amounts so an admin's partial edit can safely upgrade a legacy document.
export function rupeeFields(record) {
  if (record.currency === 'inr') return {};
  if (record.currency && record.currency !== 'usd') throw new RangeError('Unknown legacy currency.');
  const fields = { currency: 'inr' };
  for (const key of amounts) {
    if (record[key] != null) fields[key] = legacyPaise(record[key]);
  }
  return fields;
}

// Return a view. Historical payments, refunds and settlement snapshots stay untouched.
export function inRupees(record) {
  if (!record || record.currency === 'inr') return record;
  const result = { ...record, ...rupeeFields(record) };
  if (record.items) {
    result.items = record.items.map(item => ({
      ...item, unitPriceCents: legacyPaise(item.unitPriceCents),
    }));
  }
  return result;
}

// Normalize inside MongoDB, before any comparisons, sorting or revenue aggregation.
export function paiseExpression(path) {
  return { $cond: [{ $eq: ['$currency', 'inr'] }, path, { $multiply: [path, legacyRate] }] };
}

export const variantRupees = {
  $set: {
    priceCents: paiseExpression('$priceCents'),
    compareAtCents: { $ifNull: [paiseExpression('$compareAtCents'), '$$REMOVE'] },
    currency: 'inr',
  },
};
