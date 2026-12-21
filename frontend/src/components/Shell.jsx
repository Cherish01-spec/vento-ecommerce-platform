import { ArrowUp, ChevronDown, FlaskConical, Menu, Moon, Search, Sun, UserRound, WifiOff } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { useTheme } from '../ThemeContext';
import light from '../assets/vento-logo-light.svg';
import dark from '../assets/vento-logo-dark.svg';
import icon from '../assets/vento-icon.svg';
import { Skeleton } from './ui';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  return (
    <button className="round theme" onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}>
      {isDark ? <Sun /> : <Moon />}
    </button>
  );
}

export function DemoModeBanner({ demoMode }) {
  return demoMode && (
    <div className="demo" role="status">
      <FlaskConical size={14} /> Demo Mode — No Real Charges
    </div>
  );
}

export function Navbar({ health, open }) {
  const { theme } = useTheme();
  const { user, loading } = useAuth();
  return (
    <header id="top">
      <DemoModeBanner demoMode={health.demoMode} />
      <nav className="wrap" aria-label="Main navigation">
        <Link to="/" className="brand" aria-label="Vento home">
          <img src={theme === 'dark' ? dark : light} alt="Vento" />
        </Link>
        <div className="links">
          <NavLink to="/" end>Home</NavLink>
          <button onClick={() => open('Categories')}>Categories <ChevronDown size={15} /></button>
          <button onClick={() => open('About Vento')}>About</button>
        </div>
        <div className="tools">
          <button className="search" onClick={() => open('Search')} aria-label="Search Vento">
            <Search size={19} /><span>Search Vento</span><kbd>/</kbd>
          </button>
          <ThemeToggle />
          {loading ? <Skeleton width="44px" height="44px" /> : (
            <Link className="account-link" to={user ? '/account' : '/login'}
              aria-label={user ? 'My account' : 'Log in'}>
              <UserRound size={19} /><span>{user ? 'Account' : 'Log in'}</span>
            </Link>
          )}
          <button className="round menu" onClick={() => open('Menu')} aria-label="Open menu"><Menu /></button>
        </div>
      </nav>
    </header>
  );
}

export function Footer({ health, open }) {
  return (
    <footer className="wrap">
      <div className="copyright">
        <img src={icon} alt="" width="36" height="36" /> © {new Date().getFullYear()} Vento
      </div>
      {health.status === 'loading' ? <Skeleton width="7rem" /> : (
        <button onClick={() => open('Store status')}>
          {health.status === 'offline' ? <><WifiOff size={16} />Offline preview</> : 'Store status'}
        </button>
      )}
      <a href="#top">Back to top <ArrowUp size={16} /></a>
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
      <p>The store is online. {health.demoMode && 'Demo Mode — No Real Charges'}</p>
      <p>Payment options configured for this store include {payments}.</p>
    </>
  );
}
