import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Box, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles, UserRound } from 'lucide-react';
import { useTheme } from '../ThemeContext';
import { HeroWave } from '../components/Shell';
import { otpPage, warmDestination } from '../preload';
import { Spinner, useToast } from '../components/ui';
import { AuthCard, RoleCards, useFlow } from './SignInFlow';
import { request } from './api';
import backpack from '../assets/backpack.webp';
import iconDark from '../assets/vento-icon-dark.svg';
import iconLight from '../assets/vento-icon-light.svg';

export function AccessForm({ register = false }) {
  const { theme } = useTheme();
  const { health, prefill, returnTo, setChallenge } = useFlow();
  const navigate = useNavigate();
  const notify = useToast();
  const pending = useRef(false);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const demo = !register && health.demoMode;

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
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
      setError(failure.status === 409 ? 'That email is already registered. Log in instead.' : failure.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <div className="access-art" aria-hidden="true">
        <HeroWave className="access-wave" idPrefix="access" />

        <div className="access-hero-inner">
          <div className="access-brand-hero">
            <span className="access-emblem">
              <img src={theme === 'dark' ? iconDark : iconLight} alt="" width="56" height="56" />
            </span>
            <div>
              <div className="eyebrow">Vento Official Store</div>
              <h2 className="access-hero-title">Designed in 3D, built for everyday<span>.</span></h2>
            </div>
          </div>

          <div className="access-orbit">
            <img src={backpack} alt="" width="920" height="920" fetchPriority="high" />
          </div>

          <div className="access-hero-pills">
            <span className="access-feature-pill"><Box size={14} /> Interactive 3D Studio</span>
            <span className="access-feature-pill"><ShieldCheck size={14} /> Vento Assured</span>
            <span className="access-feature-pill"><Sparkles size={14} /> Fast Official Dispatch</span>
          </div>
        </div>
      </div>
      <div className="access-content">
        <AuthCard title={register ? 'Create account' : 'Welcome back'}>
          <form className="auth-form" onSubmit={submit}
            key={demo && prefill ? `${prefill.email}:${prefill.nonce ?? 0}` : 'manual'}>
            {register && (
              <label>Full name
                <span className="input-wrap"><UserRound size={17} />
                  <input name="name" autoComplete="name" placeholder="Your name" required maxLength={100} />
                </span>
              </label>
            )}
            <label>Email address
              <span className="input-wrap"><Mail size={17} />
                <input name="email" type="email" autoComplete="username" placeholder="you@example.com"
                  defaultValue={demo ? prefill?.email : ''} required maxLength={254} />
              </span>
            </label>
            <div>
              <label htmlFor="password">Password</label>
              <div className="input-wrap">
                <LockKeyhole size={17} />
                <input id="password" name="password" type={visible ? 'text' : 'password'}
                  required minLength={8} maxLength={72} defaultValue={demo ? prefill?.password : ''}
                  placeholder={register ? 'At least 8 characters' : 'Enter your password'}
                  autoComplete={register ? 'new-password' : 'current-password'} />
                <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
                  onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</button>
              </div>
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="action" disabled={busy} aria-busy={busy}>
              {busy ? <><Spinner /> {register ? 'Creating account…' : 'Signing in…'}</> :
                <>{register ? 'Create account' : 'Log in'} <ArrowRight /></>}
            </button>
          </form>
          <p className="switch-auth">
            {register ? 'Already have an account?' : 'New to Vento?'}{' '}
            <Link to={register ? '/login' : '/register'}>{register ? 'Log in' : 'Create an account'}</Link>
          </p>
        </AuthCard>
        {demo && <RoleCards />}
      </div>
    </>
  );
}
