import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Heart, LogOut, MapPin, Menu, Moon,
  Package, Search, ShoppingBag, Sun, Truck, UserRound, WifiOff,
} from 'vento-frontend/icons';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useCart } from '../CartContext';
import { useDeliveryLocation } from '../LocationContext';
import { useTheme } from '../ThemeContext';
// The intro preloads the dark logo. Keep the matching light wordmark ready for the first switch.
import light from '../assets/vento-logo-light.svg?inline';
import dark from '../assets/vento-logo-dark.svg';
import icon from '../assets/vento-icon.svg';
import { Skeleton, Spinner } from './ui';
import Globe from 'lucide-react/icons/globe';
import { creator } from '../config/creator';

export function ThemeToggle({ compact = false }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const Icon = isDark ? Sun : Moon;
  return (
    <button data-tip={isDark ? 'Light theme' : 'Dark theme'} className={compact ? 'access-toggle theme' : 'round theme'} onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
      <Icon key={theme} size={18} />
    </button>
  );
}

export function HeroWave({ className = 'hero-wave', idPrefix = 'hero' }) {
  const gradId = `${idPrefix}-spectrum`;
  return (
    <svg className={className} viewBox="0 0 850 450" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={gradId}>
          <stop stopColor="#ff5aa5" stopOpacity="0" />
          <stop offset=".22" stopColor="#fb569d" />
          <stop offset=".42" stopColor="#aa80f8" />
          <stop offset=".68" stopColor="#38bff0" />
          <stop offset=".88" stopColor="#38edcf" />
          <stop offset="1" stopColor="#dbff85" />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${gradId})`}>
        {Array.from({ length: 24 }, (_, i) => (
          <path key={i} style={{ strokeWidth: i ? 1 : 2 }} opacity={1 - i / 32}
            d={`M0 ${470 + i * 2} C220 438 205 ${70 + i * 6} 390 ${192 + 4 * i} S693 ${490 - 4 * i} 881 ${25 + 6 * i}`} />
        ))}
      </g>
    </svg>
  );
}

export function AccessHeader() {
  const { theme } = useTheme();
  return (
    <header className="access-header">
      <nav aria-label="Account navigation">
        <Link to="/" className="brand" aria-label="Vento home">
          <img decoding="sync" width="44" height="42" src={theme === 'dark' ? dark : light} alt="Vento" />
        </Link>
        <Link to="/" className="access-store"><ArrowLeft size={16} /> Store</Link>
        <ThemeToggle compact />
      </nav>
    </header>
  );
}

function CategoriesDropdown({ categoriesData, close }) {
  const { data, error, retry } = categoriesData;
  return (
    <div className="nav-dropdown" role="menu" aria-label="Product categories">
      {error ? (
        <div className="nav-dropdown-msg">
          <span>Could not load categories.</span>
          <button type="button" className="text-action" onClick={retry}>Retry</button>
        </div>
      ) : !data ? (
        <Skeleton height="9rem" />
      ) : (
        <>
          <Link className="list-item" role="menuitem" to="/catalog" onClick={close}>
            All products <ArrowRight />
          </Link>
          {data.categories.map(category => (
            <Link className="list-item" role="menuitem" key={category._id}
              to={'/catalog?category=' + category.slug} onClick={close}>
              {['electronics', 'apparel', 'home', 'accessories'].includes(category.slug) && (
                <span aria-hidden="true" className={'miniature ' + category.slug} />
              )}
              {category.name} <ArrowRight />
            </Link>
          ))}
        </>
      )}
    </div>
  );
}

export function Navbar({ open, categoriesData, registrationEnabled }) {
  const { theme } = useTheme();
  const { user, loading, logout, signingOut } = useAuth();
  const { totalCount } = useCart();
  const { location, detecting, requestCurrentLocation } = useDeliveryLocation();
  const { pathname, search } = useLocation();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [hoverMenu, setHoverMenu] = useState(null);
  const closeTimer = useRef(null);
  const [selectedCat, setSelectedCat] = useState(() => params.get('category') || '');
  const [searchQuery, setSearchQuery] = useState(() => params.get('q') || '');
  const [scrollHidden, setScrollHidden] = useState(false);

  useEffect(() => {
    setHoverMenu(null);
    setScrollHidden(false);
    setSelectedCat(params.get('category') || '');
    setSearchQuery(params.get('q') || '');
  }, [pathname, search]);

  useEffect(() => {
    let lastY = 0;
    let ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (window.innerWidth >= 768 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          setScrollHidden(false);
          lastY = window.scrollY;
          return;
        }
        const y = window.scrollY;
        if (document.activeElement?.closest?.('#top') || y < 80) {
          setScrollHidden(false);
        } else if (y > lastY + 10 && y > 130) {
          setScrollHidden(true);
        } else if (y < lastY - 8) {
          setScrollHidden(false);
        }
        lastY = y;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  function enterMenu(name) {
    clearTimeout(closeTimer.current);
    setHoverMenu(name);
  }

  function leaveMenu() {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setHoverMenu(null), 140);
  }

  function submitSearch(event) {
    event.preventDefault();
    const qs = new URLSearchParams();
    if (selectedCat) qs.set('category', selectedCat);
    if (searchQuery.trim()) qs.set('q', searchQuery.trim());
    navigate('/catalog' + (qs.toString() ? `?${qs.toString()}` : ''));
  }

  const firstName = user?.name?.trim()?.split(/\s+/)?.[0] || 'Account';
  const locHeading = location?.postalCode
    ? `Delivering to ${location.city && location.city !== location.postalCode ? `${location.city} ` : ''}${location.postalCode}`
    : 'Delivering to India';

  return (
    <header id="top" className={'site-header' + (scrollHidden ? ' is-scroll-hidden' : '')}>
      <div className="wrap nav-shell">
        <div className="nav-primary" aria-label="Store command bar">
          <Link to="/" className="brand" aria-label="Vento home">
            <img decoding="sync" className="brand-wordmark" width="42" height="40" src={theme === 'dark' ? dark : light} alt="Vento" />
            <img decoding="async" className="brand-icon" width="28" height="28" src={icon} alt="Vento" />
          </Link>

          <button type="button" className="nav-location-btn" onClick={() => requestCurrentLocation()}
            disabled={detecting} aria-label="Use current browser location">
            <MapPin size={17} />
            <span className="nav-tile-copy">
              <small>{detecting ? 'Detecting location…' : locHeading}</small>
              <strong>{detecting ? 'Allow in browser' : 'Use current location'}</strong>
            </span>
          </button>

          <form className="nav-search-form" role="search" onSubmit={submitSearch}>
            <select aria-label="Search department" value={selectedCat}
              onChange={e => setSelectedCat(e.target.value)}>
              <option value="">All</option>
              {(categoriesData.data?.categories ?? []).map(cat => (
                <option key={cat._id} value={cat.slug}>{cat.name}</option>
              ))}
            </select>
            <input id="nav-search-input" type="search" value={searchQuery} maxLength={120}
              aria-label="Search Vento products"
              placeholder="Search Vento"
              onChange={e => setSearchQuery(e.target.value)} />
            <button type="submit" className="nav-search-submit fill-cyan" aria-label="Submit search">
              <Search size={18} />
            </button>
          </form>

          <div className="nav-utilities">
            <ThemeToggle />

            {signingOut ? <button className="nav-stack-btn" disabled aria-busy="true"><Spinner /> Signing out…</button>
              : loading ? <Skeleton width="8.5rem" height="44px" /> : (
              <div className="nav-dropdown-wrap nav-account-wrap"
                onMouseEnter={() => enterMenu('account')}
                onMouseLeave={leaveMenu}
                onKeyDown={e => { if (e.key === 'Escape') setHoverMenu(null); }}>
                <Link className="nav-stack-btn" to={user ? '/account' : '/login'}
                  aria-expanded={hoverMenu === 'account'}
                  aria-haspopup="menu">
                  <span className="nav-tile-copy">
                    <small>Hello, {user ? firstName : 'sign in'}</small>
                    <strong>Account &amp; Lists <ChevronDown size={13} /></strong>
                  </span>
                </Link>
                {hoverMenu === 'account' && (
                  <div className="nav-dropdown nav-dropdown-right" role="menu">
                    {user ? (
                      <>
                        <Link className="list-item" role="menuitem" to="/account" onClick={() => setHoverMenu(null)}>
                          <UserRound size={16} /> My Account <ArrowRight />
                        </Link>
                        <Link className="list-item" role="menuitem" to="/orders" onClick={() => setHoverMenu(null)}>
                          <Package size={16} /> Orders <ArrowRight />
                        </Link>
                        <Link className="list-item" role="menuitem" to="/wishlist" onClick={() => setHoverMenu(null)}>
                          <Heart size={16} /> Wishlist <ArrowRight />
                        </Link>
                        {user.role !== 'CUSTOMER' && (
                          <Link className="list-item" role="menuitem" to="/dashboard/inventory" onClick={() => setHoverMenu(null)}>
                            Staff Dashboard <ArrowRight />
                          </Link>
                        )}
                        <button type="button" className="list-item" role="menuitem" disabled={signingOut} aria-busy={signingOut}
                          onClick={() => { setHoverMenu(null); logout(); }}>
                          {signingOut ? <><Spinner /> Signing out…</> : <><LogOut size={16} /> Sign out</>}
                        </button>
                      </>
                    ) : (
                      <>
                        <Link className="action fill-cyan nav-signin-cta" role="menuitem" to="/login"
                          onClick={() => setHoverMenu(null)}>
                          Sign in to Vento <ArrowRight size={15} />
                        </Link>
                        {registrationEnabled && (
                          <Link className="list-item" role="menuitem" to="/register" onClick={() => setHoverMenu(null)}>
                            Create account <ArrowRight />
                          </Link>
                        )}
                        <button type="button" className="list-item" role="menuitem"
                          onClick={() => { setHoverMenu(null); requestCurrentLocation(); }}>
                          <MapPin size={16} /> Use current location <ArrowRight />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            <Link className="nav-stack-btn nav-orders-link"
              to={user ? (user.role === 'CUSTOMER' ? '/orders' : '/dashboard/inventory') : '/login'}>
              <span className="nav-tile-copy">
                <small>{user && user.role !== 'CUSTOMER' ? 'Workspace' : 'Returns'}</small>
                <strong>{user && user.role !== 'CUSTOMER' ? 'Dashboard' : '& Orders'}</strong>
              </span>
            </Link>

            <Link className="nav-cart-btn cart-link" aria-haspopup="dialog" to="/cart" data-tip="Cart"
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                event.preventDefault();
                open('Shopping cart');
              }}
              aria-label={totalCount > 0 ? `Cart, ${totalCount > 99 ? '99+' : totalCount} ${totalCount === 1 ? 'item' : 'items'}` : 'Cart, 0 items'}>
              <span className="nav-cart-icon-wrap">
                <ShoppingBag size={20} />
                <span key={totalCount} className="cart-badge" aria-hidden="true">{totalCount > 99 ? '99+' : totalCount}</span>
              </span>
              <span className="nav-cart-label">Cart</span>
            </Link>

            <button className="round menu" onClick={() => open('Menu')} aria-label="Open menu"><Menu /></button>
          </div>
        </div>

        <nav className="nav-subdeck" aria-label="Main navigation">
          <div className="links">
            <NavLink to="/" end>Home</NavLink>
            <NavLink to="/catalog">Catalog</NavLink>

            <div className="nav-dropdown-wrap"
              onMouseEnter={() => enterMenu('categories')}
              onMouseLeave={leaveMenu}
              onKeyDown={e => { if (e.key === 'Escape') setHoverMenu(null); }}>
              <button type="button" aria-expanded={hoverMenu === 'categories'} aria-haspopup="menu"
                onClick={() => setHoverMenu(m => (m === 'categories' ? null : 'categories'))}>
                Categories <ChevronDown size={15} />
              </button>
              {hoverMenu === 'categories' && (
                <CategoriesDropdown categoriesData={categoriesData} close={() => setHoverMenu(null)} />
              )}
            </div>

            {categoriesData.loading && ['5em', '4em', '3em', '5em'].map((width, index) => (
              <span className="nav-cat-shortcut" key={index}><Skeleton width={width} /></span>
            ))}
            {(categoriesData.data?.categories ?? []).slice(0, 4).map(cat => (
              <Link key={cat._id} className="nav-cat-shortcut" to={'/catalog?category=' + cat.slug}>
                {cat.name}
              </Link>
            ))}

            {user && (
              <NavLink to="/wishlist">Wishlist</NavLink>
            )}

            {!user && (
              <div className="nav-dropdown-wrap"
                onMouseEnter={() => enterMenu('about')}
                onMouseLeave={leaveMenu}
                onKeyDown={e => { if (e.key === 'Escape') setHoverMenu(null); }}>
                <button type="button" aria-expanded={hoverMenu === 'about'} aria-haspopup="menu"
                  onClick={() => setHoverMenu(m => (m === 'about' ? null : 'about'))}>
                  About <ChevronDown size={15} />
                </button>
                {hoverMenu === 'about' && (
                  <div className="nav-dropdown nav-dropdown-about" role="menu">
                    <p>Vento brings electronics, apparel, home goods and accessories together in one official collection.</p>
                    <Link className="list-item" role="menuitem" to="/catalog" onClick={() => setHoverMenu(null)}>
                      Browse catalog <ArrowRight />
                    </Link>
                  </div>
                )}
              </div>
            )}
            <NavLink to="/creator" className="creator-nav">Creator</NavLink>
          </div>

          <button type="button" className="nav-zone-pill" onClick={() => requestCurrentLocation()} disabled={detecting}>
            <Truck size={14} />
            <span>{location?.zone ? `${location.zone} · PIN ${location.postalCode}` : 'Vento Official Dispatch · Detect location'}</span>
          </button>
        </nav>
      </div>
    </header>
  );
}

function GitHubLink() {
  return (
    <a className="round" href={creator.links.github} target="_blank" rel="noopener noreferrer"
      aria-label={`${creator.displayName} on GitHub`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 1a11.2 11.2 0 0 0-3.54 21.83c.56.1.76-.24.76-.54v-2.1c-3.12.68-3.78-1.33-3.78-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.02-.7.08-.68.08-.68 1.13.08 1.72 1.16 1.72 1.16 1 1.71 2.63 1.22 3.27.93.1-.72.39-1.22.71-1.5-2.49-.28-5.11-1.24-5.11-5.54 0-1.22.44-2.22 1.15-3.01-.11-.29-.5-1.43.11-2.97 0 0 .94-.3 3.08 1.15a10.71 10.71 0 0 1 5.61 0c2.14-1.45 3.08-1.15 3.08-1.15.61 1.54.22 2.68.11 2.97.72.79 1.15 1.79 1.15 3.01 0 4.31-2.63 5.25-5.13 5.53.4.35.76 1.03.76 2.08v3.1c0 .3.2.65.77.54A11.2 11.2 0 0 0 12 1Z" />
      </svg>
    </a>
  );
}

export function CreatorMenuLinks({ close }) {
  return (
    <>
      <NavLink className="list-item creator-nav" to="/creator" onClick={close}>
        Creator <ArrowRight />
      </NavLink>
      <div className="creator-credit menu-credit">
        <span>Built by {creator.displayName} · {creator.handle}</span>
        <GitHubLink />
      </div>
    </>
  );
}

export function Footer({ health, open }) {
  const { displayName, handle, initials, links } = creator;
  return (
    <footer className="wrap">
      <div className="copyright">
        <img decoding="async" src={icon} alt="" width="30" height="30" /> © {new Date().getFullYear()} Vento
      </div>
      {health.status === 'loading' ? <Skeleton width="7rem" /> : (
        <button onClick={() => open('Store status')}>
          {health.status === 'offline' ? <><WifiOff size={16} />Offline preview</> : 'Store status'}
        </button>
      )}
      <a href="#top" aria-label="Back to top" onClick={event => {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
        document.querySelector('#top .brand')?.focus({ preventScroll: true });
      }}>Back to top <ArrowUp size={16} /></a>
      <div className="creator-credit">
        <div className="credit-byline">
          <span className="credit-seal" aria-hidden="true">{initials}</span>
          <div>
            <strong>Designed &amp; Built by {displayName} <span>({handle})</span></strong>
            <small>Open-Source MERN E-Commerce Platform</small>
          </div>
        </div>
        <div className="credit-actions">
          <GitHubLink />
          {links.linkedin && <a className="round" href={links.linkedin} target="_blank" rel="noopener noreferrer"
            aria-label={`${displayName} on LinkedIn`}><b aria-hidden="true">in</b></a>}
          {links.portfolio && <a className="round" href={links.portfolio} target="_blank" rel="noopener noreferrer"
            aria-label={`${displayName}’s portfolio`}><Globe /></a>}
          <Link className="btn-secondary" to={links.portfolio || '/creator'}
            target={links.portfolio ? '_blank' : undefined} rel="noopener noreferrer">
            Meet the Creator <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </footer>
  );
}

export function StoreStatus({ health }) {
  if (health.status === 'loading') return <Skeleton height="3rem" />;
  if (health.status === 'offline') return (
    <>
      <p>The store is offline. You can still browse the featured collections.</p>
      <button className="action" onClick={health.retry}>Try again</button>
    </>
  );

  const payments = health.paymentMode === 'STRIPE' ? 'Stripe Sandbox and cash on delivery'
    : health.demoMode && health.paymentMode === 'DEMO_SIM' ? 'Demo simulator and cash on delivery'
    : 'Cash on delivery';
  return (
    <>
      <p>The store is online.</p>
      <p>Payment options configured for this store include {payments}.</p>
    </>
  );
}
