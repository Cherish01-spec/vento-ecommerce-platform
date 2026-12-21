export async function request(path, body, signal) {
  let response, result;
  try {
    response = await fetch('/api/' + path, {
      credentials: 'include',
      cache: 'no-store',
      signal: signal ?? AbortSignal.timeout(body ? 40_000 : 8000),
      ...(body && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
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
      retryAfter: failure?.details?.retryAfter,
    });
  }
  return result.data;
}
