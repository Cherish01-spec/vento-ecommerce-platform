import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react';
import { useToast } from '../components/ui';
import { AuthCard, RoleCards, useFlow } from './SignInFlow';
import { request } from './api';

export function AccessForm({ register = false }) {
  const { health, prefill, setChallenge } = useFlow();
  const navigate = useNavigate();
  const notify = useToast();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const demo = !register && health.demoMode;

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const { name, email, password } = Object.fromEntries(new FormData(event.currentTarget));
    if (register && !name.trim()) return setError('Enter your name.');
    if (register && email.toLowerCase().endsWith('@vento.demo')) {
      return setError('This domain is reserved for demo accounts. Use a different email.');
    }
    if (new TextEncoder().encode(password).length > 72) {
      return setError('Your password exceeds 72 bytes. Try a shorter password.');
    }
    setBusy(true);
    setError('');
    try {
      if (register) {
        await request('auth/register', { name: name.trim(), email, password });
        notify('Account created. Log in to continue.');
        navigate('/login', { replace: true });
      } else {
        const data = await request('auth/login', { email, password });
        setChallenge({ ...data, email, resendAt: Date.now() + 60_000 });
        navigate('/verify-otp');
      }
    } catch (failure) {
      setError(failure.status === 409 ? 'That email is already registered. Log in instead.' : failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AuthCard title={register ? 'Create account' : 'Welcome back'}>
        <form className="auth-form" onSubmit={submit} key={demo && prefill ? prefill.email : 'manual'}>
          {register && (
            <label>Full name
              <span className="input-wrap"><UserRound />
                <input name="name" autoComplete="name" placeholder="Your name" required maxLength={100} />
              </span>
            </label>
          )}
          <label>Email address
            <span className="input-wrap"><Mail />
              <input name="email" type="email" autoComplete="username" placeholder="you@example.com"
                defaultValue={demo ? prefill?.email : ''} required maxLength={254} />
            </span>
          </label>
          <div>
            <label htmlFor="password">Password</label>
            <div className="input-wrap">
              <LockKeyhole />
              <input id="password" name="password" type={visible ? 'text' : 'password'}
                required minLength={8} maxLength={72} defaultValue={demo ? prefill?.password : ''}
                placeholder={register ? 'At least 8 characters' : 'Enter your password'}
                autoComplete={register ? 'new-password' : 'current-password'} />
              <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
                onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</button>
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="action" disabled={busy}>
            {busy ? 'Please wait…' : register ? 'Create account' : 'Log in'} <ArrowRight />
          </button>
        </form>
        <p className="switch-auth">
          {register ? 'Already have an account?' : 'New to Vento?'}{' '}
          <Link to={register ? '/login' : '/register'}>{register ? 'Log in' : 'Create an account'}</Link>
        </p>
      </AuthCard>
      {demo && <RoleCards />}
    </>
  );
}
