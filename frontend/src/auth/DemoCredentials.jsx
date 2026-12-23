import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SessionLoading } from '../AuthContext';
import { CopyButton } from '../components/ui';
import { request } from './api';
import { AuthHeading, useFlow } from './SignInFlow';
import { roles } from './roles';

export function DemoCredentials() {
  const { health } = useFlow();
  if (health.status === 'loading') return <SessionLoading />;
  if (!health.demoMode) return <Navigate to="/login" replace />;
  return <CredentialTable />;
}

function CredentialTable() {
  const { setPrefill } = useFlow();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [accounts, setAccounts] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const selected = params.get('role');

  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const { credentials } = await request('demo/credentials');
        if (!current) return;
        const rows = Object.keys(roles).map(role => credentials.find(item => item.role === role));
        if (!rows.every(row => row?.email && row.password)) throw new Error('Demo accounts are unavailable.');
        setAccounts(rows);
      } catch (failure) {
        if (!current) return;
        if (failure.status === 404) navigate('/login', { replace: true });
        else setError(failure.message);
      }
    }
    load();
    return () => { current = false; };
  }, [attempt, navigate]);

  function choose({ role, email, password }) {
    setPrefill({ role, email, password, nonce: Date.now() });
    navigate('/login', { replace: true });
  }

  return (
    <section className="auth-card credentials">
      <Link className="back-link" to="/login"><ArrowLeft size={16} /> Back to sign in</Link>
      <AuthHeading title="Demo credentials"
        subtitle="Choose a role to autofill sign-in or copy the details. Demo orders incur no real charges." />
      {error ? (
        <p role="alert">{error} <button onClick={() => { setError(''); setAttempt(n => n + 1); }}>Retry</button></p>
      ) : !accounts ? <SessionLoading /> : (
        <table aria-label="Demo roles and permissions">
          <thead>
            <tr><th>Role</th><th>Permissions</th><th>Email / ID</th><th>Password</th><th>Login</th></tr>
          </thead>
          <tbody>
            {accounts.map(account => {
              const { role, email, password } = account;
              const { label, icon: Icon, permissions } = roles[role];
              return (
                <tr key={role} className={role === selected ? 'selected' : ''}>
                  <th scope="row"><span className="role-name">
                    <span className={'role-icon ' + role}><Icon size={20} /></span>{label}
                  </span></th>
                  <td className="permissions">{permissions}</td>
                  <td>
                    <small>Email / ID</small>
                    <div className="copy-value">{email}
                      <CopyButton value={email} ariaLabel={'Copy ' + label + ' email'} />
                    </div>
                  </td>
                  <td>
                    <small>Password</small>
                    <div className="copy-value">{password}
                      <CopyButton value={password} ariaLabel={'Copy ' + label + ' password'} />
                    </div>
                  </td>
                  <td><button className="auth-submit" onClick={() => choose(account)}>
                    Use on Login <ArrowRight />
                  </button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
