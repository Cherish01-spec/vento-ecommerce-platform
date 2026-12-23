// One delayed signal for overlapping route imports and foreground requests.
const listeners = new Set();
let pending = 0;
let visible = false;
let timer;

function publish(next) {
  if (visible === next) return;
  visible = next;
  listeners.forEach(notify => notify());
}

export const progressVisible = () => visible;
export function subscribeProgress(notify) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export async function withProgress(work) {
  if (++pending === 1) timer = setTimeout(() => publish(true), 120);
  try {
    return await work;
  } finally {
    if (--pending === 0) {
      clearTimeout(timer);
      publish(false);
    }
  }
}
