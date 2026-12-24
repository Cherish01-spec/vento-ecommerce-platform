import { withProgress } from './activity';
import { warmCatalog } from './catalog/cache';
import { routeStyles, productPage, otpPage, dashboard, inventory, analytics } from './preload';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { RequireRole } from './AuthContext';
import { ArrowRight, Heart, LogOut, MapPin, Package, UserRound } from 'vento-frontend/icons';
import { useDeliveryLocation } from './LocationContext';
import { Home } from './catalog/Home';
import { useCatalogData } from './catalog/data';
import { Failure } from './catalog/Products';
import { useAuth } from './AuthContext';
import { Navbar, AccessHeader, Footer, StoreStatus, CreatorMenuLinks } from './components/Shell';
import { creator } from './config/creator';
import { RouteSkeleton, CartSkeleton } from './components/Loading';
import { Modal, Skeleton, Spinner } from './components/ui';
import { useHealth } from './useHealth';

// Load the page styles in parallel with each named route export.
function lazyPage(load, name) {
  return lazy(async () => {
    const [page] = await withProgress(Promise.all([load(), routeStyles()]));
    return { default: page[name] };
  });
}

const Creator = lazy(() => withProgress(import('./pages/Creator')));
const SignInFlow = lazyPage(() => import('./auth/SignInFlow'), 'SignInFlow');
const accessFormPage = () => import('./auth/AccessForm');
const credentialsPage = () => import('./auth/DemoCredentials');
const AccessForm = lazyPage(accessFormPage, 'AccessForm');
const DemoCredentials = lazyPage(credentialsPage, 'DemoCredentials');
const VerifyOtp = lazyPage(otpPage, 'VerifyOtp');
const Account = lazyPage(() => import('./auth/Account'), 'Account');
const Catalog = lazyPage(() => import('./catalog/Catalog'), 'Catalog');
const CatalogSearch = lazyPage(() => import('./catalog/Catalog'), 'CatalogSearch');
const ProductDetail = lazyPage(productPage, 'ProductDetail');
const AllReviewsPage = lazyPage(() => import('./catalog/ReviewsPage'), 'AllReviewsPage');
const ProductReviewsPage = lazyPage(() => import('./catalog/ReviewsPage'), 'ProductReviewsPage');
const Cart = lazyPage(() => import('./commerce/Cart'), 'Cart');
const Checkout = lazyPage(() => import('./commerce/Checkout'), 'Checkout');
const OrderDetail = lazyPage(() => import('./commerce/OrderDetail'), 'OrderDetail');
const OrderSuccess = lazyPage(() => import('./commerce/OrderSuccess'), 'OrderSuccess');
const Orders = lazyPage(() => import('./commerce/Orders'), 'Orders');
const Wishlist = lazyPage(() => import('./commerce/Wishlist'), 'Wishlist');
const DashboardLayout = lazyPage(dashboard, 'DashboardLayout');
const InventoryStaff = lazyPage(inventory, 'InventoryStaff');
const OrdersManage = lazyPage(() => import('./dashboard/OrdersManage'), 'OrdersManage');
const ProductsAdmin = lazyPage(() => import('./dashboard/ProductsAdmin'), 'ProductsAdmin');
const CouponsAdmin = lazyPage(() => import('./dashboard/CouponsAdmin'), 'CouponsAdmin');
const UsersAdmin = lazyPage(() => import('./dashboard/UsersAdmin'), 'UsersAdmin');
const Analytics = lazyPage(analytics, 'Analytics');

const titles = {
  '/catalog': 'Product catalog', '/cart': 'Shopping cart', '/checkout': 'Checkout',
  '/login': 'Sign in', '/register': 'Registration', '/verify-otp': 'Verify your code',
  '/demo-credentials': 'Demo accounts', '/account': 'My account', '/wishlist': 'Wishlist',
  '/orders': 'My orders', '/reviews': 'Product reviews', '/dashboard/inventory': 'Inventory',
  '/dashboard/orders': 'Order fulfillment', '/dashboard/analytics': 'Store analytics',
  '/dashboard/products': 'Products and variants', '/dashboard/users': 'Users and roles',
  '/dashboard/coupons': 'Coupons',
};

function pageTitle(pathname, search) {
  const path = pathname.replace(/\/$/, '');
  const params = new URLSearchParams(search);
  const label = value => value.replaceAll('-', ' ').replace(/\b\w/g, c => c.toUpperCase());
  if (!path) {
    const collection = params.get('collection');
    return collection ? label(collection) + ' collection' : 'Shop electronics, apparel, home and accessories';
  }
  if (path === '/catalog') {
    if (params.get('q')) return 'Search results for “' + params.get('q') + '”';
    if (params.get('category')) return label(params.get('category'));
  }
  if (path.startsWith('/products/')) return label(path.split('/')[2]) + (path.endsWith('/reviews') ? ' reviews' : '');
  if (path.startsWith('/orders/')) return path.endsWith('/success') ? 'Order confirmation' : 'Order details and tracking';
  return titles[path] || 'Store';
}

function CategoryLinks({ close, categories }) {
  const { data, error, retry } = categories;
  if (error) return <Failure error={error} retry={retry} />;
  if (!data) return <Skeleton height="10rem" />;
  return (
    <>
      <Link className="list-item" to="/catalog" onClick={close}>All products <ArrowRight /></Link>
      {data.categories.map(category => (
        <Link className="list-item" key={category._id} to={'/catalog?category=' + category.slug}
          onClick={close}>
          {['electronics', 'apparel', 'home', 'accessories'].includes(category.slug) &&
            <span aria-hidden="true" className={'miniature ' + category.slug} />}
          {category.name} <ArrowRight /></Link>
      ))}
    </>
  );
}

export default function App() {
  const health = useHealth();
  const { user, logout, signingOut } = useAuth();
  const { location, detecting, requestCurrentLocation } = useDeliveryLocation();
  const navigate = useNavigate();
  const { pathname, search: query } = useLocation();
  useEffect(() => {
    // Start direct navigation requests while the lazy route chunk downloads.
    if (pathname === '/catalog') warmCatalog('products?' + new URLSearchParams(query));
    if (/^\/products\/[a-z0-9-]+$/.test(pathname)) warmCatalog(pathname.slice(1));
    // Fetch the matched form alongside its lazy parent.
    if (pathname === '/login' || pathname === '/register') accessFormPage().catch(() => {});
    if (pathname === '/demo-credentials') credentialsPage().catch(() => {});
    document.title = /^\/creator\/?$/i.test(pathname)
      ? `Creator — ${creator.displayName} | Vento`
      : 'Vento — ' + pageTitle(pathname, query);
  }, [pathname, query]);
  const access = /^\/(login|register|verify-otp|demo-credentials)\/?$/i.test(pathname);
  const categories = useCatalogData(access ? null : 'categories');
  const [panel, open] = useState(null);
  const previousPath = useRef(pathname);

  useEffect(() => {
    // Avoid forcing a layout on first mount. Only reset scroll on route changes.
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo(0, 0);
    open(null);
  }, [pathname]);

  useEffect(() => {
    function shortcut(event) {
      if (document.documentElement.dataset.intro) return;
      if (event.target.closest?.('input, textarea, select, dialog, [contenteditable]')) return;
      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey && !panel) {
        const inlineSearch = document.getElementById('nav-search-input');
        if (inlineSearch && inlineSearch.offsetParent !== null) {
          event.preventDefault();
          inlineSearch.focus();
          inlineSearch.select?.();
          return;
        }
        event.preventDefault();
        open('Search');
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [panel]);

  function search(q) {
    navigate(q ? '/catalog?' + new URLSearchParams({ q }) : '/catalog');
    open(null);
    window.scrollTo(0, 0);
  }

  return (
    <>
      {access ? <AccessHeader /> :
        <Navbar categoriesData={categories} open={open} registrationEnabled={health.registrationEnabled} />}
      <Suspense fallback={<RouteSkeleton />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/creator" element={<Creator />} />
          <Route path="/catalog" element={<Catalog categories={categories} />} />
          <Route path="/products/:slug" element={<ProductDetail />} />
          <Route path="/products/:slug/reviews" element={<ProductReviewsPage />} />
          <Route path="/reviews" element={<AllReviewsPage />} />
          <Route path="/cart" element={<Cart />} />
          <Route element={<RequireRole role="CUSTOMER" />}>
            <Route path="/account" element={<Account />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/checkout" element={<Checkout health={health} />} />
            <Route path="/orders/:orderNumber/success" element={<OrderSuccess health={health} />} />
            <Route path="/orders/:orderNumber" element={<OrderDetail health={health} />} />
          </Route>
          <Route element={<RequireRole role="STAFF" />}>
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<Navigate to="/dashboard/inventory" replace />} />
              <Route path="inventory" element={<InventoryStaff />} />
              <Route path="orders" element={<OrdersManage />} />
              <Route element={<RequireRole role="ADMIN" />}>
                <Route path="analytics" element={<Analytics />} />
                <Route path="products" element={<ProductsAdmin />} />
                <Route path="coupons" element={<CouponsAdmin />} />
                <Route path="users" element={<UsersAdmin />} />
              </Route>
            </Route>
          </Route>
          <Route element={<main className="access-page"><Outlet /></main>}>
            <Route element={<SignInFlow health={health} />}>
              <Route path="/login" element={<AccessForm key="login" />} />
              <Route path="/register" element={<AccessForm key="register" register />} />
              <Route path="/demo-credentials" element={<DemoCredentials />} />
              <Route path="/verify-otp" element={<VerifyOtp />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      {!access && <Footer health={health} open={open} />}
      {panel && (
        <Suspense fallback={<Modal title={panel} onClose={() => open(null)}><Skeleton height="6rem" /></Modal>}>
          <Modal key={panel} title={panel} onClose={() => open(null)}>
            {panel === 'Shopping cart' && <Suspense fallback={<div className="cart-drawer"><CartSkeleton /></div>}><Cart drawer close={() => open(null)} /></Suspense>}
            {panel === 'Menu' && (
              <div className="mobile-menu-stack">
                <button type="button" className="list-item mobile-menu-loc"
                  onClick={() => requestCurrentLocation()} disabled={detecting}>
                  <MapPin size={17} />
                  <span className="mobile-menu-loc-copy">
                    <small>{detecting ? 'Detecting location…' : location?.postalCode
                      ? `Delivering to ${location.city && location.city !== location.postalCode ? `${location.city} ` : ''}${location.postalCode}`
                      : 'Delivering to India'}</small>
                    <strong>{detecting ? 'Allow in browser' : 'Use current location'}</strong>
                  </span>
                  <ArrowRight />
                </button>

                <div className="mobile-menu-section">
                  <span className="eyebrow">Account &amp; Lists</span>
                  {user ? (
                    <>
                      <Link className="list-item" to="/account" onClick={() => open(null)}>
                        <UserRound size={17} /> Hello, {user.name?.trim()?.split(/\s+/)?.[0] || 'Account'} <ArrowRight />
                      </Link>
                      <Link className="list-item" to="/orders" onClick={() => open(null)}>
                        <Package size={17} /> Orders &amp; Returns <ArrowRight />
                      </Link>
                      <Link className="list-item" to="/wishlist" onClick={() => open(null)}>
                        <Heart size={17} /> Wishlist <ArrowRight />
                      </Link>
                      {user.role !== 'CUSTOMER' && (
                        <Link className="list-item" to="/dashboard/inventory" onClick={() => open(null)}>
                          Dashboard <ArrowRight />
                        </Link>
                      )}
                      <button type="button" className="list-item" disabled={signingOut} aria-busy={signingOut} onClick={() => { open(null); logout(); }}>
                        {signingOut ? <><Spinner /> Signing out…</> : <><LogOut size={17} /> Sign out</>}
                      </button>
                    </>
                  ) : (
                    <>
                      <Link className="action fill-cyan nav-signin-cta" to="/login" onClick={() => open(null)}>
                        Sign in to Vento <ArrowRight size={16} />
                      </Link>
                      {health.registrationEnabled && (
                        <Link className="list-item" to="/register" onClick={() => open(null)}>
                          Create account <ArrowRight />
                        </Link>
                      )}
                    </>
                  )}
                </div>

                <div className="mobile-menu-section">
                  <span className="eyebrow">Browse</span>
                  <Link className="list-item" to="/" onClick={() => open(null)}>Home <ArrowRight /></Link>
                  <Link className="list-item" to="/catalog" onClick={() => open(null)}>Catalog <ArrowRight /></Link>
                  <Link className="list-item" to="/cart" onClick={() => open(null)}>Cart <ArrowRight /></Link>
                  <button type="button" className="list-item" onClick={() => open('Categories')}>Categories <ArrowRight /></button>
                  <button type="button" className="list-item" onClick={() => open('About Vento')}>About Vento <ArrowRight /></button>
                  <CreatorMenuLinks close={() => open(null)} />
                </div>
              </div>
            )}
            {panel === 'Search' && <CatalogSearch submit={search} />}
            {panel === 'Categories' && <CategoryLinks categories={categories} close={() => open(null)} />}
            {panel === 'About Vento' && (
              <>
                <p>Vento brings electronics, apparel, home goods and accessories together in one collection of everyday essentials.</p>
                <button className="action" onClick={() => open('Categories')}>Browse categories <ArrowRight /></button>
              </>
            )}
            {panel === 'Store status' && <StoreStatus health={health} />}
          </Modal>
        </Suspense>
      )}
    </>
  );
}
