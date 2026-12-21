import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { request } from './auth/api';
import { canAccess, roles } from './auth/roles';
import { Skeleton } from './components/ui';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const data = await request('auth/me');
        if (active) setUser(canAccess(data.user?.role, 'CUSTOMER') ? data.user : null);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => { active = false; };
  }, []);

  // Recheck role changes, expired cookies and sign-outs from another tab.
  useEffect(() => {
    if (!user) return;
    let active = true;
    async function refresh() {
      try {
        const data = await request('auth/me');
        if (active) setUser(canAccess(data.user?.role, 'CUSTOMER') ? data.user : null);
      } catch (error) {
        if (active && error.status === 401) setUser(null);
      }
    }
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
    };
  }, [user]);

  async function verify(pendingToken, otp) {
    const { user: verified } = await request('auth/verify-otp', { pendingToken, otp });
    if (!canAccess(verified?.role, 'CUSTOMER')) throw new Error('Unrecognized account role.');
    setUser(verified);
  }

  async function logout() {
    try {
      await request('auth/logout', {});
    } catch (error) {
      if (error.status !== 401) throw error;
    }
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, verify, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function SessionLoading() {
  return <div className="auth-card" role="status" aria-label="Checking session">
    <Skeleton width="60%" height="2rem" /><Skeleton height="3rem" /><Skeleton height="3rem" />
  </div>;
}

export function RequireRole({ role }) {
  const { user, loading } = useAuth();
  if (loading) return <SessionLoading />;
  if (!user) return <Navigate to="/login" replace />;
  if (!canAccess(user.role, role)) return <Navigate to={roles[user.role].home} replace />;
  return <Outlet />;
}
