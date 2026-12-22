import { useEffect, useState } from 'react';
import { apiUrl } from './auth/api';

const initial = { status: 'loading', demoMode: false, paymentMode: null };

export function useHealth() {
  const [health, setHealth] = useState(initial);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const refresh = () => setAttempt(n => n + 1);
    const interval = setInterval(() => {
      if (!document.hidden && navigator.onLine) refresh();
    }, 30000);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    async function check() {
      try {
        const response = await fetch(apiUrl('health'), {
          signal: controller.signal, cache: 'no-store',
        });
        if (!response.ok) throw new Error('Health check failed');
        const { ok, data } = await response.json();
        if (ok !== true || data?.status !== 'ok' || typeof data.demoMode !== 'boolean'
          || !['STRIPE', 'DEMO_SIM', 'COD'].includes(data.paymentMode)) {
          throw new Error('Invalid health response');
        }
        if (active) setHealth({
          status: 'online', demoMode: data.demoMode, paymentMode: data.paymentMode,
        });
      } catch {
        if (active) setHealth({ ...initial, status: 'offline' });
      } finally {
        clearTimeout(timeout);
      }
    }

    check();
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt]);

  function retry() {
    setHealth(initial);
    setAttempt(n => n + 1);
  }

  return { ...health, retry };
}
