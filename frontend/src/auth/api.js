const rawBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
const API_PREFIX = rawBase
  ? (rawBase.endsWith('/api') ? rawBase : `${rawBase}/api`)
  : '/api';

export function apiUrl(path = '') {
  const cleaned = String(path).replace(/^\/+/, '');
  return cleaned ? `${API_PREFIX}/${cleaned}` : API_PREFIX;
}

export async function apiRequest(path, { method, body, headers, signal } = {}) {
  const hasBody = body !== undefined;
  const verb = method ?? (hasBody ? 'POST' : 'GET');
  let response, result;
  try {
    response = await fetch(apiUrl(path), {
      method: verb,
      credentials: 'include',
      cache: 'no-store',
      signal: signal ?? AbortSignal.timeout(verb === 'GET' ? 8000 : 40_000),
      headers: {
        ...(hasBody && { 'Content-Type': 'application/json' }),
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
