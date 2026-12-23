import { warmCatalog } from './catalog/cache';

export const routeStyles = () => import('./styles/routes.css');
export const productPage = () => import('./catalog/ProductDetail');
export const otpPage = () => import('./auth/VerifyOtp');
export const dashboard = () => import('./dashboard/DashboardLayout');
export const inventory = () => import('./dashboard/InventoryStaff');
export const analytics = () => import('./dashboard/Analytics');

export function warmProduct(slug) {
  if (navigator.connection?.saveData) return;
  warmCatalog('products/' + encodeURIComponent(slug));
  Promise.all([routeStyles(), productPage()]).catch(() => {});
}

// Hints only. Route guards and the API still check the verified role.
export function warmDestination(role, returnTo) {
  if (navigator.connection?.saveData) return;
  const path = returnTo?.split('?')[0];
  const loaders = {
    '/cart': () => import('./commerce/Cart'),
    '/checkout': () => import('./commerce/Checkout'),
    '/wishlist': () => import('./commerce/Wishlist'),
    '/orders': () => import('./commerce/Orders'),
    '/account': () => import('./auth/Account'),
  };
  if (loaders[path]) loaders[path]().catch(() => {});
  else if (role === 'ADMIN' || role === 'STAFF') {
    Promise.all([dashboard(), role === 'ADMIN' ? analytics() : inventory()]).catch(() => {});
  } else {
    warmCatalog('products?inStock=true&sort=name');
  }
}
