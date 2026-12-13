import { useCallback, useEffect, useRef, useState } from 'react';
import { SAMPLE_MODE } from '../lib/data.js';
import { REVIEW_API } from './gateConfig.js';

// Live from the review API when the build has one, else the published copy (served live by the dev server).
const URL_ = REVIEW_API ? `${REVIEW_API}/api/data/decisions.json` : `${import.meta.env.BASE_URL}data/decisions.json`;

/**
 * The decisions history, data/decisions.json (no notes): from the review API, or the committed copy in public/data.
 * status 'loading' | 'ready' | 'missing' | 'failed'. In sample mode it is 'missing' without fetching (the log is about real data).
 */
export function useDecisionsLog() {
  const [state, setState] = useState(() => (SAMPLE_MODE ? { status: 'missing', rows: [] } : { status: 'loading', rows: [] }));
  const live = useRef(true);
  const refetch = useCallback(async () => {
    if (SAMPLE_MODE) return;
    try {
      const res = await fetch(URL_, { cache: 'no-cache' });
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
