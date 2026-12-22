import { Boxes, ShieldCheck, ShoppingBag } from 'vento-frontend/icons';

export const roles = {
  CUSTOMER: {
    label: 'Customer', icon: ShoppingBag, home: '/',
    summary: 'Track orders',
    permissions: 'Shop, track orders, download invoices and review purchases.',
  },
  STAFF: {
    label: 'Staff', icon: Boxes, home: '/dashboard/inventory',
    summary: 'Manage inventory',
    permissions: 'Customer access plus stock updates, fulfillment and product edits.',
  },
  ADMIN: {
    label: 'Admin', icon: ShieldCheck, home: '/dashboard/analytics',
    summary: 'Oversee the store',
    permissions: 'Staff access plus catalog, coupons, user roles and analytics.',
  },
};

export function canAccess(role, required) {
  const levels = ['CUSTOMER', 'STAFF', 'ADMIN'];
  return levels.includes(required) && levels.indexOf(role) >= levels.indexOf(required);
}
