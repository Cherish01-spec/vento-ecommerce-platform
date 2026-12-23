import { useEffect, useState } from 'react';
import { publicCatalog, request } from '../auth/api';
import { cachedCatalog, loadCatalog } from './cache';

export function useCatalogData(path) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({});
  const current = result.path === path && result.attempt === attempt;

  const cached = current ? null : cachedCatalog(path)?.data;

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
    const work = publicCatalog(path)
      ? loadCatalog(path, { force: attempt > 0 })
      : request(path, undefined, signal);
    work.then(
      data => { if (!controller.signal.aborted) setResult({ path, attempt, data }); },
      error => {
        if (controller.signal.aborted) return;
        const data = cachedCatalog(path)?.data;
        setResult({ path, attempt, data, error: data ? null : error });
      },
    );
    return () => controller.abort();
  }, [path, attempt]);

  return {
    data: current ? result.data : cached,
    error: current ? result.error : null,
    loading: !current && !cached,
    retry: () => setAttempt(n => n + 1),
  };
}

export { formatMoney as price } from '../commerce/format';

export function flatten(nodes, depth = 0) {
  return nodes.flatMap(node => [{ ...node, depth }, ...flatten(node.children ?? [], depth + 1)]);
}

export function templatesFor(nodes) {
  const templates = new Map();
  for (const node of flatten(nodes)) {
    for (const { key, label, values } of node.attributeTemplates) {
      if (!templates.has(key)) templates.set(key, { key, label, values: new Set() });
      for (const value of values) templates.get(key).values.add(value);
    }
  }
  return [...templates.values()];
}

export function readAttributes(raw) {
  if (!raw) return {};
  try {
    const pairs = raw.startsWith('{') ? Object.entries(JSON.parse(raw))
      : raw.split(',').map(pair => pair.split(':').map(part => part.trim()));
    return Object.fromEntries(pairs.map(([key, values]) => [key, [values].flat().map(String)]));
  } catch {
    return {};
  }
}

export const preferred = variants => variants.find(v => v.availableQty > 0) ?? variants[0];
