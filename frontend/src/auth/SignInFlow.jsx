import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { ArrowUpRight, Check } from 'lucide-react';
import { SessionLoading, useAuth } from '../AuthContext';
import { StatusIcon, useToast } from '../components/ui';
import { request } from './api';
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

  if (loading) return <SessionLoading />;
  if (user) return <Navigate to={returnTo || roles[user.role].home} replace />;
  return <Outlet context={{ health, prefill, setPrefill, challenge, setChallenge, returnTo }} />;
}

export function RoleCards() {
  const { health, prefill, setPrefill } = useFlow();
  const notify = useToast();
  const [accounts, setAccounts] = useState(null);
  const [busyRole, setBusyRole] = useState('');

  useEffect(() => {
    if (!health.demoMode) return;
    let active = true;
    request('demo/credentials')
      .then(({ credentials }) => {
        if (!active || !Array.isArray(credentials)) return;
        const map = {};
        for (const item of credentials) {
          if (item?.role && item.email && item.password) map[item.role] = item;
        }
        setAccounts(map);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [health.demoMode]);

  async function fillRole(role, label) {
    if (busyRole) return;
    let entry = accounts?.[role];
    if (!entry) {
      setBusyRole(role);
      try {
        const { credentials } = await request('demo/credentials');
        const map = {};
        for (const item of credentials ?? []) {
          if (item?.role && item.email && item.password) map[item.role] = item;
        }
        setAccounts(map);
        entry = map[role];
      } catch (failure) {
        notify(failure.message || 'Demo accounts are unavailable right now.', 'warning');
        return;
      } finally {
        setBusyRole('');
      }
    }
    if (!entry?.email || !entry?.password) {
      notify('Demo account credentials unavailable.', 'warning');
      return;
    }
    setPrefill({ role, email: entry.email, password: entry.password, nonce: Date.now() });
    notify(`${label} demo credentials filled.`);
  }

  return (
    <section className="demo-roles" aria-labelledby="demo-heading">
      <h2 id="demo-heading">Try a demo account</h2>
      <div>
        {Object.entries(roles).map(([role, { label, icon: Icon, summary }]) => {
          const active = prefill?.role === role || (accounts?.[role]?.email && prefill?.email === accounts[role].email);
          return (
            <button key={role} type="button"
              aria-pressed={Boolean(active)}
              disabled={busyRole === role}
              onClick={() => fillRole(role, label)}>
              <span className={'role-icon ' + role}><Icon size={20} /></span>
              <span>{label}<small>{summary}</small></span>
              {active ? <Check size={17} /> : <ArrowUpRight size={17} />}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function AuthCard({ label = 'Vento account', title, children }) {
  return (
    <section className="auth-card">
      <div className="eyebrow"><StatusIcon name="lock" size={46} />{label}</div>
      <h1>{title}<span>.</span></h1>
      {children}
    </section>
  );
}
