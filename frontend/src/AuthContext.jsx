import { Fragment, createContext, useRef, useContext, useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { apiRequest, clearSessionToken, getSessionToken, request, setSessionToken } from './auth/api';
import { canAccess, roles } from './auth/roles';
import { RouteSkeleton } from './components/Loading';
import { Skeleton, useToast } from './components/ui';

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
  const notify = useToast();
  const navigate = useNavigate();
  const signingOutRef = useRef(false);
  const [signingOut, setSigningOut] = useState(false);
  const [epoch, setEpoch] = useState(0);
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
    let refreshing = false;
    let active = true;
    async function refresh() {
      if (refreshing || signingOutRef.current) return;
      refreshing = true;
      try {
        const data = await request('auth/me');
        if (active && !signingOutRef.current) {
          const next = data.user;
          if (!canAccess(next?.role, 'CUSTOMER')) setUser(null);
          else if (Object.keys(next).some(key => user[key] !== next[key])) setUser(next);
        }
      } catch (error) {
        if (active && error.status === 401) {
          clearSessionToken();
          rememberSession(false);
          setUser(null);
        }
      } finally { refreshing = false; }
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

  function logout() {
    if (signingOutRef.current) return;
    signingOutRef.current = true;
    // Capture the bearer token synchronously before dropping all private client state.
    const work = apiRequest('auth/logout', { method: 'POST', keepalive: true });
    clearSessionToken();
    rememberSession(false);
    try {
      localStorage.removeItem('vento_guest_cart_v1');
      localStorage.removeItem('vento_delivery_location');
    } catch { /* Storage may be disabled. */ }
    try {
      sessionStorage.removeItem('vento_delivery_pin');
      for (const key of Object.keys(sessionStorage)) {
        if (/^vento_(order|stripe_pending)_/.test(key)) sessionStorage.removeItem(key);
      }
    } catch { /* Storage may be disabled. */ }
    setSigningOut(true);
    navigate('/', { replace: true });
    setUser(null);
    setEpoch(n => n + 1);
    work.catch(error => {
      if (error.status !== 401) notify('Signed out locally. Could not confirm server sign-out.', 'warning');
    }).finally(() => {
      signingOutRef.current = false;
      setSigningOut(false);
    });
  }

  return (
    <AuthContext.Provider value={{ user, loading, verify, logout, signingOut }}>
      <Fragment key={epoch}>{children}</Fragment>
    </AuthContext.Provider>
  );
}

export function SessionLoading() {
  return <div className="auth-card" role="status" aria-label="Checking session">
    <Skeleton width="60%" height="2rem" /><Skeleton height="3rem" /><Skeleton height="3rem" />
  </div>;
}

export function RequireRole({ role }) {
  const { user, loading, signingOut } = useAuth();
  const location = useLocation();
  if (loading) return <RouteSkeleton />;
  if (signingOut) return <Navigate to="/" replace />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!canAccess(user.role, role)) return <Navigate to={roles[user.role].home} replace />;
  return <Outlet />;
}
