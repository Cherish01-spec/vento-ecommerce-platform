import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { useToast } from '../components/ui';
import { AuthCard } from './SignInFlow';
import { roles } from './roles';

export function Account({ title = 'My account' }) {
  const { user, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const notify = useToast();

  async function signOut() {
    setBusy(true);
    try {
      await logout();
      notify('You’re logged out.');
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return (
    <AuthCard label={roles[user.role].label + ' access'} title={title}>
      <p>Signed in as <strong>{user.name}</strong><br />{user.email}</p>
      {title !== 'My account' && <p>The {title.toLowerCase()} dashboard is coming soon.</p>}
      {user.role !== 'CUSTOMER' && title !== 'Inventory' && (
        <Link className="back-link" to="/dashboard/inventory">Inventory</Link>
      )}
      {user.role === 'ADMIN' && title !== 'Analytics' && (
        <Link className="back-link" to="/dashboard/analytics">Analytics</Link>
      )}
      <Link className="back-link" to="/">Return to store</Link>
      {error && <p role="alert">{error}</p>}
      <button className="action" onClick={signOut} disabled={busy}><LogOut /> Log out</button>
    </AuthCard>
  );
}
