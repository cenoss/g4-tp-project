import { useMemo, useSyncExternalStore } from 'react';

// Hash routing with a query part: #/view/section?key=value. Every page keeps its own path; the query carries
// filters, the open panel stack (open=move:EV-…,evidence:FIG-…), range and view state, so any view can be linked.
const EVENT = 'psd:route';

function subscribe(cb) {
  window.addEventListener('hashchange', cb);
  window.addEventListener('popstate', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('hashchange', cb);
    window.removeEventListener('popstate', cb);
    window.removeEventListener(EVENT, cb);
  };
}
const snapshot = () => window.location.hash;

export function parseHash(hash) {
  const raw = String(hash ?? '').replace(/^#/, '');
  const [path, qs = ''] = raw.split('?');
  const [, view = '', section = ''] = path.split('/');
  return { view, section: section || undefined, query: new URLSearchParams(qs) };
}

export const buildHash = (view, section, query) => {
  const qs = query ? new URLSearchParams(query).toString().replace(/%3A/gi, ':').replace(/%2C/gi, ',') : '';
  return `#/${view}${section ? `/${section}` : ''}${qs ? `?${qs}` : ''}`;
};

/** Changes the URL without a page load. `replace` keeps Back from stepping through every filter click. */
export function navigate(hash, { replace = false } = {}) {
  if (hash === window.location.hash) return;
  if (replace) window.history.replaceState(null, '', hash);
  else window.history.pushState(null, '', hash);
  window.dispatchEvent(new Event(EVENT));
}

/** Current hash, re-read on every route change. */
export function useHash() {
  return useSyncExternalStore(subscribe, snapshot, () => '');
}

/** { view, section, query } of the current hash. */
export function useRoute() {
  const hash = useHash();
  return useMemo(() => parseHash(hash), [hash]);
}

/** The current hash with some query keys changed (null / '' removes a key). */
export function hashWith(patch, hash = window.location.hash) {
  const { view, section, query } = parseHash(hash);
  const q = new URLSearchParams(query);
  for (const [k, v] of Object.entries(patch)) {
    if (v == null || v === '') q.delete(k); else q.set(k, v);
  }
  return buildHash(view || 'harbor', section, q);
}

export function setQuery(patch, opts = { replace: true }) {
  navigate(hashWith(patch), opts);
}

/** True when the reader asked for reduced motion: scroll and focus effects then jump instead of animating. */
export const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
