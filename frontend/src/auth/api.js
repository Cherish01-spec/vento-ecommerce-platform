import { withProgress } from '../activity';

const rawBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const API_PREFIX = rawBase
  ? (rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`)
  : '/api';
const TOKEN_KEY = 'vento.sessionToken';

export function getSessionToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setSessionToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage access errors cleanly.
  }
}

export function clearSessionToken() {
  setSessionToken('');
}

export function apiUrl(path = '') {
  const cleaned = String(path).replace(/^\/+/, '');
  return cleaned ? `${API_PREFIX}/${cleaned}` : API_PREFIX;
}

// Only these endpoints are guaranteed to have no user-dependent fields.
export const publicCatalog = path => /^(?:categories|products(?:\?[^#]*|\/[a-z0-9-]+)?)$/.test(path);

export function apiRequest(path, options = {}) {
  const work = send(path, options);
  return options.silent ? work : withProgress(work);
}

async function send(path, { method, body, headers, signal, keepalive = false }) {
  const hasBody = body !== undefined;
  const verb = method ?? (hasBody ? 'POST' : 'GET');
  const shared = verb === 'GET' && publicCatalog(path);
  const anonymous = shared || path === 'health' || path === 'demo/credentials';
  const token = anonymous ? '' : getSessionToken();
  let response, result;
  try {
    response = await fetch(apiUrl(path), {
      method: verb,
      credentials: anonymous ? 'omit' : 'include',
      cache: shared ? 'default' : 'no-store',
      keepalive,
      signal: signal ?? AbortSignal.timeout(verb === 'GET' ? 8000 : 40_000),
      headers: {
        ...(hasBody && { 'Content-Type': 'application/json' }),
        ...(token && { Authorization: `Bearer ${token}` }),
        ...headers,
      },
      ...(hasBody && { body: JSON.stringify(body) }),
    });
    result = await response.json();
  } catch {
    throw new Error('Could not reach Vento. Check your connection and try again.');
  }

  if (!response.ok || !result.ok) {
    const failure = result.error;
    throw Object.assign(new Error(failure?.message || 'Please try again.'), {
      status: response.status,
      code: failure?.code,
      details: failure?.details,
      retryAfter: failure?.details?.retryAfter,
    });
  }
  return result.data;
}

export async function request(path, body, signal) {
  return apiRequest(path, { body, signal });
}
