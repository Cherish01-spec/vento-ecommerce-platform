import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { otpPage, warmDestination } from '../preload';
import { Skeleton, Spinner, useToast } from '../components/ui';
import { AuthCard, RoleCards, useFlow } from './SignInFlow';
import { request } from './api';
import { roles } from './roles';

function RegistrationLock({ demo }) {
  return (
    <AuthCard title="Registration Temporarily Restricted">
      <p>{demo
        ? 'Only demo accounts are available for new visitors right now. Choose Customer, Staff or Admin to explore Vento.'
        : 'New account creation is currently restricted. You can still sign in with an existing account.'}</p>
      {demo && <Link className="auth-submit" to="/demo-credentials">Use a Demo Account <ArrowRight size={17} /></Link>}
      <Link className={demo ? 'auth-secondary' : 'auth-submit'} to="/login">Back to Sign In</Link>
    </AuthCard>
  );
}

export function AccessForm({ register = false }) {
  const { health, prefill, returnTo, setChallenge } = useFlow();
  const navigate = useNavigate();
  const notify = useToast();
  const pending = useRef(false);
  const [editedNonce, setEditedNonce] = useState(null);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const demo = !register && health.demoMode;
  const selected = demo && prefill && editedNonce !== prefill.nonce ? prefill.role : null;
  const locked = !health.registrationEnabled;
  const checking = health.status === 'loading';

  if (register && checking) {
    return <section className="auth-card" aria-busy="true"><Skeleton height="3rem" /><Skeleton height="6rem" /></section>;
  }
  if (register && locked) return <RegistrationLock demo={health.demoMode} />;

  async function submit(event) {
    event.preventDefault();
    if (pending.current || (register && locked)) return;
    const { name, email, password } = Object.fromEntries(new FormData(event.currentTarget));
    if (register && !name.trim()) return setError('Enter your name.');
    if (register && email.toLowerCase().endsWith('@vento.demo')) {
      return setError('This domain is reserved for demo accounts. Use a different email.');
    }
    if (new TextEncoder().encode(password).length > 72) {
      return setError('Your password exceeds 72 bytes. Try a shorter password.');
    }
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      if (register) {
        await request('auth/register', { name: name.trim(), email, password });
        notify('Account created. Log in to continue.');
        navigate('/login', { replace: true });
      } else {
        otpPage().catch(() => {});
        if (prefill?.email === email || returnTo) warmDestination(prefill?.role, returnTo);
        const data = await request('auth/login', { email, password });
        setChallenge({ ...data, roleHint: prefill?.email === email ? prefill.role : null, email, resendAt: Date.now() + 60_000 });
        navigate('/verify-otp');
      }
    } catch (failure) {
      if (register && failure.code === 'REGISTRATION_RESTRICTED') health.retry();
      setError(failure.status === 409 ? 'That email is already registered. Log in instead.' : failure.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <AuthCard showLock={!register} title={register ? 'Create an account' : 'Welcome back'}
      subtitle={register ? 'Set up your customer account.' : 'Sign in to your Vento account.'}>
      {!register && locked && (
        <p className={checking ? 'registration-notice skeleton' : 'registration-notice'} inert={checking}>
          <span>Registration is paused.{(demo || checking) && <>{' '}
            <span>Try a <Link to="/demo-credentials">demo account</Link>.</span></>}</span>
        </p>
      )}
      <form className="auth-form" onSubmit={submit}
        onChange={() => { if (prefill) setEditedNonce(prefill.nonce); }}
        key={demo && prefill ? `${prefill.email}:${prefill.nonce}` : 'manual'}>
        {register && (
          <label>Full name
            <span className="auth-input"><UserRound size={17} />
              <input name="name" autoComplete="name" placeholder="Your name" required maxLength={100} />
            </span>
          </label>
        )}
        <label>Email address
          <span className="auth-input"><Mail size={17} />
            <input name="email" type="email" autoComplete="username" enterKeyHint="next" placeholder="you@example.com"
              defaultValue={demo ? prefill?.email : ''} required maxLength={254}
              onKeyDown={event => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                const { password } = event.currentTarget.form.elements;
                if (!password.value && event.currentTarget.validity.valid) {
                  event.preventDefault();
                  password.focus();
                }
              }} />
          </span>
        </label>
        <div>
          <label htmlFor="password">Password</label>
          <div className="auth-input">
            <LockKeyhole size={17} />
            <input id="password" name="password" enterKeyHint="go" type={visible ? 'text' : 'password'}
              required minLength={8} maxLength={72} defaultValue={demo ? prefill?.password : ''}
              placeholder={register ? 'At least 8 characters' : 'Enter your password'}
              autoComplete={register ? 'new-password' : 'current-password'} />
            <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
              aria-controls="password" onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        <button className={register ? 'auth-submit' : 'auth-submit action'} disabled={busy} aria-busy={busy}>
          {busy ? <><Spinner /> {register ? 'Creating account…' : 'Signing in…'}</> :
            <>{register ? 'Create account' : selected ? `Sign in as ${roles[selected].label}` : 'Sign in'} <ArrowRight size={18} /></>}
        </button>
      </form>
      {!register && checking && (
        <div className="demo-roles" aria-hidden="true">
          <div className="role-heading"><Skeleton width="40%" /><Skeleton width="36%" /></div>
          <div className="role-options">
            {['customer', 'staff', 'admin'].map(role => <Skeleton key={role} height="var(--role-height)" />)}
          </div>
        </div>
      )}
      {demo && <RoleCards disabled={busy} selected={selected}
        onRoleChange={() => { setError(''); setVisible(false); }} />}
      {!locked && <p className="switch-auth">
        {register ? 'Already have an account?' : 'New to Vento?'}{' '}
        <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link>
      </p>}
    </AuthCard>
  );
}
