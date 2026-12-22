import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { clearSessionToken, getSessionToken, request, setSessionToken } from './auth/api';
import { canAccess, roles } from './auth/roles';
import { Skeleton } from './components/ui';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// A hint only. The HTTP-only cookie or bearer session token + /auth/me determine identity and roles.
const sessionKey = 'vento.checkSession';
function shouldCheckSession() {
  if (getSessionToken()) return true;
  try {
    const hint = localStorage.getItem(sessionKey);
    return hint === null ? localStorage.getItem('vento.theme') !== null : hint === '1';
  } catch { return true; }
}

function rememberSession(check) {
  try { localStorage.setItem(sessionKey, check ? '1' : '0'); } catch { /* Storage disabled */ }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(shouldCheckSession);

  useEffect(() => {
    if (!loading) {
      rememberSession(false);
      return;
    }
    let active = true;
    async function hydrate() {
      try {
        const data = await request('auth/me');
        if (!active) return;
        rememberSession(true);
        setUser(canAccess(data.user?.role, 'CUSTOMER') ? data.user : null);
      } catch (error) {
        if (active && error.status === 401) {
          clearSessionToken();
          rememberSession(false);
        }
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
        if (active && error.status === 401) {
          clearSessionToken();
          rememberSession(false);
          setUser(null);
        }
      }
    }
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
    };
  }, [user]);

  async function verify(pendingToken, otp) {
    const { user: verified, sessionToken } = await request('auth/verify-otp', { pendingToken, otp });
    if (!canAccess(verified?.role, 'CUSTOMER')) throw new Error('Unrecognized account role.');
    if (sessionToken) setSessionToken(sessionToken);
    rememberSession(true);
    setUser(verified);
  }

  async function logout() {
    try {
      await request('auth/logout', {});
    } catch (error) {
      if (error.status !== 401) throw error;
    }
    clearSessionToken();
    rememberSession(false);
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
  const location = useLocation();
  if (loading) return <SessionLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!canAccess(user.role, role)) return <Navigate to={roles[user.role].home} replace />;
  return <Outlet />;
}
