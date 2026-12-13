import { useCallback, useEffect, useRef, useState } from 'react';
import { SAMPLE_MODE } from '../lib/data.js';

/**
 * The decisions history, data/decisions.json: the committed notes-free copy in public/data, served live by the dev server.
 * status 'loading' | 'ready' | 'missing' | 'failed'. In sample mode it is 'missing' without fetching (the log is about real data).
 */
export function useDecisionsLog() {
  const [state, setState] = useState(() => (SAMPLE_MODE ? { status: 'missing', rows: [] } : { status: 'loading', rows: [] }));
  const live = useRef(true);
  const refetch = useCallback(async () => {
    if (SAMPLE_MODE) return;
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}data/decisions.json`, { cache: 'no-cache' });
      if (res.status === 404) { if (live.current) setState({ status: 'missing', rows: [] }); return; }
      if (!res.ok) throw new Error(String(res.status));
      const json = await res.json();
      if (!Array.isArray(json?.rows)) throw new Error('bad file');
      if (live.current) setState({ status: 'ready', rows: json.rows });
    } catch {
      if (live.current) setState((s) => ({ status: s.status === 'ready' ? 'ready' : 'failed', rows: s.rows }));
    }
  }, []);
  useEffect(() => { live.current = true; refetch(); return () => { live.current = false; }; }, [refetch]);
  return { ...state, refetch };
}
