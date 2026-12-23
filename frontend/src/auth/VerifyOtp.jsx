import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Clock3 } from 'lucide-react';
import { useAuth } from '../AuthContext';
import { warmDestination } from '../preload';
import { Spinner, CopyButton, useToast } from '../components/ui';
import { AuthCard, useFlow } from './SignInFlow';
import { request } from './api';

function timeLeft(deadline, now) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

function clock(seconds) {
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

export function VerifyOtp() {
  const { challenge } = useFlow();
  if (!challenge) return <Navigate to="/login" replace />;
  return <CodeForm />;
}

function CodeForm() {
  const { health, challenge, setChallenge, returnTo } = useFlow();
  const { verify } = useAuth();
  const { pendingToken, email, expiresAt, resendAt, demoOtp } = challenge;
  const [now, setNow] = useState(Date.now);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [failures, setFailures] = useState(0);
  const pending = useRef(false);
  const input = useRef(null);
  const notify = useToast();
  const remaining = timeLeft(Date.parse(expiresAt), now);
  const cooldown = timeLeft(resendAt, now);
  const expired = !remaining || failures >= 5;
  const isDemo = health.demoMode && Boolean(demoOtp);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (expired || pending.current || code.length !== 6) return;
    pending.current = true;
    warmDestination(challenge.roleHint, returnTo);
    setBusy('verify');
    setError('');
    try {
      await verify(pendingToken, code);
      notify('You’re signed in.');
    } catch (failure) {
      if (failure.code === 'INVALID_OTP') {
        setFailures(n => n + 1);
        setCode('');
      }
      setError(failure.message);
      input.current?.focus();
    } finally {
      pending.current = false;
      setBusy('');
    }
  }

  async function resend() {
    if (expired || pending.current || cooldown) return;
    pending.current = true;
    setBusy('resend');
    setError('');
    try {
      const data = await request('auth/resend-otp', { pendingToken });
      setChallenge({ ...data, roleHint: challenge.roleHint, email, resendAt: Date.now() + 60_000 });
      setCode('');
      setNow(Date.now());
      notify('Your new code is ready.');
      input.current?.focus();
    } catch (failure) {
      if (failure.retryAfter) {
        setChallenge({ ...challenge, resendAt: Date.now() + failure.retryAfter * 1000 });
      }
      if (['INVALID_OTP', 'OTP_UNAVAILABLE'].includes(failure.code)) setFailures(5);
      setError(failure.message);
    } finally {
      pending.current = false;
      setBusy('');
    }
  }

  return (
    <AuthCard label="Two-step verification" title="Verify your login">
      {expired ? (
        <p role="alert">{!remaining ? 'This code has expired.' : error || 'This code is no longer valid.'} Log in again for a new code.</p>
      ) : (
        <>
          <p>{isDemo ? 'Enter the demo code below for ' : 'Enter the six-digit code sent to '}<strong>{email}</strong>.</p>
          {isDemo && (
            <div className="demo-code">
              <div>Demo OTP<strong>{demoOtp}</strong></div>
              <CopyButton key={pendingToken} value={demoOtp} label="Copy OTP" />
            </div>
          )}
          <form className="auth-form" onSubmit={submit}>
            <label>Verification code
              <input className="otp-input" ref={input} type="text" inputMode="numeric" autoComplete="one-time-code"
                pattern="[0-9]{6}" required placeholder="000000" value={code} readOnly={Boolean(busy)}
                onChange={event => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
            </label>
            <div className="otp-timing">
              <span><Clock3 size={16} /> Expires in {clock(remaining)}</span>
              <button type="button" onClick={resend} aria-busy={busy === 'resend'} disabled={Boolean(busy || cooldown)}>
                {busy === 'resend' ? <><Spinner /> Sending…</> : 'Resend OTP'}{cooldown > 0 && ' (' + clock(cooldown) + ')'}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            <button className="action" aria-busy={busy === 'verify'} disabled={Boolean(busy) || code.length !== 6}>
              {busy === 'verify' ? <><Spinner /> Verifying OTP…</> : <>Verify OTP <ArrowRight /></>}
            </button>
          </form>
        </>
      )}
      <Link to="/login" replace className="back-link"><ArrowLeft size={16} /> Back to login</Link>
    </AuthCard>
  );
}
