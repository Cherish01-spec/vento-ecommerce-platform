import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { SessionLoading, useAuth } from '../AuthContext';
import { roles } from './roles';

export const useFlow = () => useOutletContext();

export function SignInFlow({ health }) {
  const { loading, user } = useAuth();
  const { pathname } = useLocation();
  // Credentials and pending challenges live only for this group of routes.
  const [prefill, setPrefill] = useState(null);
  const [challenge, setChallenge] = useState(null);

  useEffect(() => {
    if (pathname !== '/login' || !health.demoMode) setPrefill(null);
    if (pathname !== '/verify-otp') setChallenge(null);
  }, [pathname, health.demoMode]);

  if (loading) return <SessionLoading />;
  if (user) return <Navigate to={roles[user.role].home} replace />;
  return <Outlet context={{ health, prefill, setPrefill, challenge, setChallenge }} />;
}

export function RoleCards() {
  return (
    <section className="demo-roles" aria-labelledby="demo-heading">
      <h2 id="demo-heading">Try a demo account</h2>
      <div>
        {Object.entries(roles).map(([role, { label, icon: Icon, summary }]) => (
          <Link key={role} to={'/demo-credentials?role=' + role}>
            <span className={'role-icon ' + role}><Icon size={20} /></span>
            <span>{label}<small>{summary}</small></span>
            <ArrowUpRight size={17} />
          </Link>
        ))}
      </div>
    </section>
  );
}

export function AuthCard({ label = 'Vento account', title, children }) {
  return (
    <section className="auth-card">
      <div className="eyebrow">{label}</div>
      <h1>{title}<span>.</span></h1>
      {children}
    </section>
  );
}
