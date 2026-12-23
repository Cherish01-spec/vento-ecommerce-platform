import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { Box, Check, ChevronRight, SunMoon, Truck } from 'lucide-react';
import headphones from '../assets/headphones.webp';
import { HeroWave } from '../components/Shell';
import { SessionLoading, useAuth } from '../AuthContext';
import { Spinner, useToast } from '../components/ui';
import { apiRequest } from './api';
import { roles } from './roles';

export const useFlow = () => useOutletContext();

export function SignInFlow({ health }) {
  const { loading, user } = useAuth();
  const { pathname, state } = useLocation();
  // Credentials and pending challenges live only for this group of routes.
  const [prefill, setPrefill] = useState(null);
  const [challenge, setChallenge] = useState(null);
  const [returnTo, setReturnTo] = useState(() => (
    typeof state?.from === 'string'
      && state.from.startsWith('/')
      && !/^\/(login|register|verify-otp|demo-credentials)/.test(state.from)
      ? state.from
      : null
  ));

  useEffect(() => {
    if (pathname !== '/login' || !health.demoMode) setPrefill(null);
    if (pathname !== '/verify-otp') setChallenge(null);
  }, [pathname, health.demoMode]);

  useEffect(() => {
    if (typeof state?.from === 'string'
      && state.from.startsWith('/')
      && !/^\/(login|register|verify-otp|demo-credentials)/.test(state.from)) {
      setReturnTo(state.from);
    }
  }, [state?.from]);

  if (user) return <Navigate to={returnTo || roles[user.role].home} replace />;
  const directory = /^\/demo-credentials\/?$/i.test(pathname);
  const login = /^\/(login|verify-otp)\/?$/i.test(pathname);
  return (
    <div className={directory ? 'access-directory' : 'access-split'} data-login={login || undefined}>
      {!login && <div className="access-backdrop" aria-hidden="true" />}
      {!directory && (
        <aside className="access-art" aria-label="Featured product">
          <div className="access-editorial">
            <div className="access-kicker">Vento Air Wireless</div>
            <h2>Sound in motion<span>.</span></h2>
            <p>Hear every detail. Leave the noise behind.</p>
          </div>
          <div className="access-visual">
            {!login && <HeroWave className="access-wave" idPrefix="access" />}
            <img className="access-product" src={headphones} width="626" height="612"
              alt="Vento Air wireless headphones in brushed silver" loading="lazy" decoding="async" />
          </div>
          <div className="access-features">
            <span><Box size={16} /> 3D previews</span>
            <span><Truck size={16} /> Live tracking</span>
            <span><SunMoon size={16} /> Light &amp; dark</span>
          </div>
        </aside>
      )}
      <div className="access-content">
        {loading ? <SessionLoading /> :
          <Outlet context={{ health, prefill, setPrefill, challenge, setChallenge, returnTo }} />}
      </div>
    </div>
  );
}

export function RoleCards({ disabled, selected, onRoleChange }) {
  const { setPrefill } = useFlow();
  const notify = useToast();
  const [busyRole, setBusyRole] = useState('');

  const accounts = useRef(null);
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    // Share one in-flight request with early taps. Retry on selection if prefetch failed.
    const controller = new AbortController();
    const signal = AbortSignal.any?.([controller.signal, AbortSignal.timeout(8000)]);
    const work = apiRequest('demo/credentials', { silent: true, signal });
    accounts.current = work;
    work.catch(() => {
      if (accounts.current === work) accounts.current = null;
    });
    return () => {
      accounts.current = undefined;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!confirmation) return;
    const timer = setTimeout(() => setConfirmation(null), 2100);
    return () => clearTimeout(timer);
  }, [confirmation]);

  async function fillRole(role) {
    if (busyRole || disabled) return;
    if (selected === role) {
      setPrefill(null);
      setConfirmation(null);
      onRoleChange();
      return;
    }
    setBusyRole(role);
    accounts.current ??= apiRequest('demo/credentials');
    try {
      const { credentials } = await accounts.current;
      if (!accounts.current) return;
      const entry = credentials?.find(item => item.role === role);
      if (!entry?.email || !entry.password) throw new Error('Demo account credentials unavailable.');
      setPrefill({ role, email: entry.email, password: entry.password, nonce: Date.now() });
      onRoleChange();
      setConfirmation({ role });
    } catch (failure) {
      if (accounts.current === undefined) return;
      accounts.current = null;
      notify(failure.message || 'Demo accounts are unavailable right now.', 'warning');
    } finally {
      setBusyRole('');
    }
  }

  return (
    <section className="demo-roles" aria-labelledby="demo-heading">
      <div className="role-heading">
        <div className="role-feedback">
          <h2 id="demo-heading">Demo accounts</h2>
          {confirmation && selected === confirmation.role && (
            <span className="role-toast" aria-hidden="true">
              <Check size={14} /> {roles[confirmation.role].label} autofilled
            </span>
          )}
        </div>
        <Link to="/demo-credentials">View credentials <ChevronRight size={15} /></Link>
      </div>
      <span className="sr-only" role="status">
        {selected && `${roles[selected].label} demo credentials filled. Choose Sign in to continue.`}
      </span>
      <div className="role-options">
        {Object.entries(roles).map(([role, { label, icon: Icon }]) => (
          <button key={role} type="button" className={role} aria-pressed={selected === role}
            aria-busy={busyRole === role}
            disabled={disabled || !!busyRole} onClick={() => fillRole(role)}>
            <span className="role-icon">
              {busyRole === role ? <Spinner /> : selected === role ? <Check size={18} /> : <Icon size={18} />}
            </span>
            {label}
            <small>{selected === role ? 'Clear' : 'Autofill'}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

export function AuthHeading({ title, subtitle }) {
  return (
    <div className="auth-heading">
      <h1>{title}<span aria-hidden="true">.</span></h1>
      {subtitle && <p>{subtitle}</p>}
    </div>
  );
}

export function AuthCard({ title, subtitle, showLock, children }) {
  return (
    <section className="auth-card">
      <AuthHeading title={title} subtitle={subtitle} />
      {showLock && <span className="login-lock" aria-hidden="true"><span /></span>}
      {children}
    </section>
  );
}
