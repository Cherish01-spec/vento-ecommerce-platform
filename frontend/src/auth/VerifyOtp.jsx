import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, Check, Clock3, RotateCw } from 'lucide-react';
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

const emptyDigits = () => Array(6).fill('');

function CodeForm() {
  const { health, challenge, setChallenge, returnTo } = useFlow();
  const { verify } = useAuth();
  const { pendingToken, email, expiresAt, resendAt, demoOtp } = challenge;
  const [now, setNow] = useState(Date.now);
  const [digits, setDigits] = useState(emptyDigits);
  const code = digits.join('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [failures, setFailures] = useState(0);
  const pending = useRef(false);
  const inputs = useRef([]);
  const notify = useToast();
  const remaining = timeLeft(Date.parse(expiresAt), now);
  const cooldown = timeLeft(resendAt, now);
  const expired = !remaining || failures >= 5;
  const isDemo = health.demoMode && Boolean(demoOtp);

  useEffect(() => {
    warmDestination(challenge.roleHint, returnTo);
  }, [challenge.roleHint, returnTo]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  function updateDigit(index, value) {
    if (pending.current) return;
    const numbers = value.replace(/\D/g, '').slice(0, 6);
    if (value && !numbers) return;
    // Mobile one-time-code autofill and paste can deliver the whole code to any cell.
    const start = numbers.length === 6 ? 0 : index;
    const next = [...digits];
    if (!numbers) next[start] = '';
    for (let i = 0; i < numbers.length && start + i < next.length; i++) {
      next[start + i] = numbers[i];
    }
    setError('');
    setDigits(next);
    inputs.current[Math.min(5, start + numbers.length)]?.focus();
  }

  function fillDemoCode() {
    if (!isDemo || pending.current || expired) return;
    setDigits(demoOtp.split(''));
    setError('');
    // Leave the keyboard closed on touch devices. Verification still requires a submit.
    notify('Demo code filled.');
  }

  function moveDigit(event, index) {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      event.preventDefault();
      updateDigit(index - 1, '');
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      inputs.current[index + (event.key === 'ArrowLeft' ? -1 : 1)]?.focus();
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (expired || pending.current || code.length !== 6) return;
    pending.current = true;
    setBusy('verify');
    setError('');
    try {
      await verify(pendingToken, code);
      notify('You’re signed in.');
    } catch (failure) {
      if (failure.code === 'INVALID_OTP') {
        setFailures(n => n + 1);
        setDigits(emptyDigits());
      }
      setError(failure.message);
      inputs.current[0]?.focus();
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
      setDigits(emptyDigits());
      setNow(Date.now());
      notify('Your new code is ready.');
      inputs.current[0]?.focus();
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
    <AuthCard showLock title={expired ? 'Sign in again' : 'Verify sign-in'}
      subtitle={!expired && <>{isDemo ? 'Enter the code for' : 'Enter the code sent to'}{' '}
        <strong className="otp-email">{email}</strong></>}>
      {expired ? (
        <p className="otp-expired" role="alert">
          {!remaining ? 'This code has expired.' : error || 'This code is no longer valid.'} Sign in again for a new code.
        </p>
      ) : (
        <form className="auth-form otp-form" onSubmit={submit}>
          {isDemo && (
            <div className="demo-code">
              <div>Demo OTP<strong>{demoOtp}</strong></div>
              <CopyButton key={pendingToken} value={demoOtp} label="Copy" ariaLabel="Copy OTP" />
              <button type="button" className="otp-fill" onClick={fillDemoCode}
                disabled={Boolean(busy)} aria-label="Fill demo OTP">
                {code === demoOtp ? <Check size={16} /> : <ArrowDown size={16} />} Fill
              </button>
            </div>
          )}
          <fieldset className="code-field">
            <legend>Verification code</legend>
            <div className="code-digits">
              {digits.map((digit, index) => (
                <input key={index} className="verification-code" type="text" inputMode="numeric"
                  ref={node => { inputs.current[index] = node; }}
                  aria-label={`Digit ${index + 1} of 6`} autoComplete={index ? 'off' : 'one-time-code'}
                  enterKeyHint="done" pattern="[0-9]" required value={digit} readOnly={Boolean(busy)}
                  onFocus={event => event.target.select()}
                  onClick={event => event.currentTarget.select()}
                  onKeyDown={event => moveDigit(event, index)}
                  onPaste={event => {
                    event.preventDefault();
                    updateDigit(index, event.clipboardData.getData('text'));
                  }}
                  onChange={event => updateDigit(index, event.target.value)} />
              ))}
            </div>
          </fieldset>
          <div className="otp-timing">
            <span><Clock3 size={15} /> Expires in {clock(remaining)}</span>
            <button type="button" onClick={resend} aria-busy={busy === 'resend'} disabled={Boolean(busy || cooldown)}>
              {busy === 'resend' ? <><Spinner /> Sending…</> : cooldown
                ? `Resend in ${clock(cooldown)}`
                : <><RotateCw size={14} /> Resend OTP</>}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="auth-submit action" aria-busy={busy === 'verify'} disabled={Boolean(busy) || code.length !== 6}>
            {busy === 'verify' ? <><Spinner /> Verifying OTP…</> : <>Verify OTP <ArrowRight size={18} /></>}
          </button>
        </form>
      )}
      <Link to="/login" replace className="back-link otp-back"><ArrowLeft size={16} /> Back to sign in</Link>
    </AuthCard>
  );
}
