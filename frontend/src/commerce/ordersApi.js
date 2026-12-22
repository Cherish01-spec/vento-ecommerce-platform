import { useEffect, useState } from 'react';
import { apiUrl, getSessionToken, request } from '../auth/api';

const productMetaCache = new Map();
const pendingLookups = new Map();

function fallbackSlug(title) {
  return String(title ?? '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function lookupProductMeta(item) {
  const pid = item.productId ? String(item.productId) : '';
  const vid = item.variantId ? String(item.variantId) : '';
  const cacheKey = pid ? `${pid}:${vid || item.sku || ''}` : '';
  if (cacheKey && productMetaCache.has(cacheKey)) {
    return productMetaCache.get(cacheKey);
  }
  if (!item.title) return { slug: '', image: item.image || '' };

  if (cacheKey && pendingLookups.has(cacheKey)) {
    return pendingLookups.get(cacheKey);
  }

  const promise = (async () => {
    try {
      const qs = new URLSearchParams({ q: item.title });
      const data = await request('products?' + qs.toString());
      const products = data?.products ?? [];
      const match = products.find(p => pid && String(p._id) === pid)
        ?? products.find(p => p.title?.toLowerCase() === item.title?.toLowerCase())
        ?? products[0];
      if (!match) {
        const res = { slug: fallbackSlug(item.title), image: item.image || '' };
        if (cacheKey) productMetaCache.set(cacheKey, res);
        return res;
      }
      const variant = (match.variants ?? []).find(v => (vid && String(v._id) === vid) || v.sku === item.sku)
        ?? match.variants?.[0];
      const res = {
        slug: match.slug || fallbackSlug(item.title),
        image: variant?.images?.[0] || item.image || '',
      };
      if (cacheKey) productMetaCache.set(cacheKey, res);
      return res;
    } catch {
      return { slug: fallbackSlug(item.title), image: item.image || '' };
    } finally {
      if (cacheKey) pendingLookups.delete(cacheKey);
    }
  })();

  if (cacheKey) pendingLookups.set(cacheKey, promise);
  return promise;
}

export function useResolvedOrderItems(items) {
  const [metaByKey, setMetaByKey] = useState({});

  useEffect(() => {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return;
    let active = true;

    async function resolveAll() {
      const entries = await Promise.all(list.map(async item => {
        const key = `${item.productId ?? ''}:${item.variantId ?? item.sku ?? ''}`;
        if (item.slug && item.image) {
          return [key, { slug: item.slug, image: item.image }];
        }
        const resolved = await lookupProductMeta(item);
        return [
          key,
          {
            slug: item.slug || resolved.slug,
            image: item.image || resolved.image,
          },
        ];
      }));
      if (!active) return;
      setMetaByKey(Object.fromEntries(entries));
    }

    resolveAll();
    return () => { active = false; };
  }, [items]);

  return (Array.isArray(items) ? items : []).map(item => {
    const key = `${item.productId ?? ''}:${item.variantId ?? item.sku ?? ''}`;
    const meta = metaByKey[key];
    return {
      ...item,
      slug: item.slug || meta?.slug || fallbackSlug(item.title),
      image: item.image || meta?.image || '',
    };
  });
}

export async function downloadOrderInvoice(orderNumber) {
  const token = getSessionToken();
  const response = await fetch(apiUrl('orders/' + encodeURIComponent(orderNumber) + '/invoice'), {
    credentials: 'include',
    cache: 'no-store',
    ...(token && { headers: { Authorization: `Bearer ${token}` } }),
  });
  if (!response.ok) {
    let message = 'Could not download invoice.';
    try {
      const json = await response.json();
      if (json?.error?.message) message = json.error.message;
    } catch {
      // Ignore non-JSON failure bodies.
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `vento-invoice-${orderNumber}.pdf`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const orderStatusLabels = {
  PENDING_PAYMENT: 'Pending payment',
  CONFIRMED: 'Confirmed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const paymentStatusLabels = {
  PENDING: 'Pending',
  DUE: 'Due on delivery',
  PAID: 'Paid',
  FAILED: 'Failed',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
  REFUND_PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
};

export const paymentMethodLabels = {
  STRIPE: 'Stripe Sandbox',
  DEMO_SIM: 'Demo Simulator',
  COD: 'Cash on Delivery',
};
