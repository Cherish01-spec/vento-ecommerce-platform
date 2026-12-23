import { apiRequest, apiUrl, publicCatalog } from '../auth/api';
import { withProgress } from '../activity';

const memory = new Map();
const requests = new Map();
const prefix = 'vento.public.v1:' + apiUrl() + ':';
const freshMs = 60_000;
const maxAge = 300_000;
const limit = 24;

function remember(path, record) {
  if (memory.size >= limit && !memory.has(path)) memory.delete(memory.keys().next().value);
  memory.set(path, record);
}

export function cachedCatalog(path) {
  if (!publicCatalog(path)) return;
  let record = memory.get(path);
  if (!record) {
    try {
      record = JSON.parse(sessionStorage.getItem(prefix + path));
      if (record?.data && Number.isFinite(record.time)) remember(path, record);
    } catch { /* Storage is optional. */ }
  }
  if (record?.data && Date.now() - record.time < maxAge) return record;
}

function save(path, data) {
  const record = { time: Date.now(), data };
  remember(path, record);
  try {
    const key = prefix + path;
    sessionStorage.removeItem(key);
    const keys = Object.keys(sessionStorage).filter(k => k.startsWith(prefix));
    if (keys.length >= limit) sessionStorage.removeItem(keys[0]);
    sessionStorage.setItem(key, JSON.stringify(record));
  } catch { /* Quota or storage access denied. */ }
  return data;
}

export function loadCatalog(path, { force = false, prefetch = false } = {}) {
  if (!publicCatalog(path)) throw new Error('Only public catalogue data can be cached.');
  const cached = cachedCatalog(path);
  if (!force && cached && Date.now() - cached.time < freshMs) return Promise.resolve(cached.data);
  if (!requests.has(path)) {
    const work = apiRequest(path, { silent: true })
      .then(data => save(path, data))
      .catch(error => {
        if (error.status === 404 || error.status === 400) {
          memory.delete(path);
          try { sessionStorage.removeItem(prefix + path); } catch {}
        }
        throw error;
      }).finally(() => requests.delete(path));
    requests.set(path, work);
  }
  const work = requests.get(path);
  return prefetch || cached ? work : withProgress(work);
}

export function warmCatalog(path) {
  if (publicCatalog(path)) loadCatalog(path, { prefetch: true }).catch(() => {});
}
