import Papa from 'papaparse';
import { useCallback, useEffect, useRef, useState } from 'react';
import { VALIDATORS } from './schema.js';

// Every view reads exactly these files from /data (PRD v3 §4.4).
export const DATA_FILES = [
  'events.json',
  'figures.csv',
  'verdicts.json',
  'outlets.json',
  'recommendations.json',
  'watch_briefs.json',
];

// Real data is the default. ?data=sample loads the fictional sample in public/data-sample instead.
export const SAMPLE_MODE = new URLSearchParams(window.location.search).get('data') === 'sample';
const BASE = `${import.meta.env.BASE_URL}${SAMPLE_MODE ? 'data-sample' : 'data'}/`;

// PRD file convention: missing values are empty in CSV and null in JSON, never zero.
// Papa's dynamicTyping turns "" into "", so normalise empties to null explicitly.
function parseCsv(text) {
  const { data, errors } = Papa.parse(text.trim(), { header: true, dynamicTyping: true, skipEmptyLines: true });
  if (errors.length) throw new Error(errors[0].message);
  return data.map((row) =>
    Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v === '' || v === undefined ? null : v])),
  );
}

async function loadFile(name, base = BASE) {
  const res = await fetch(base + name, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const parsed = name.endsWith('.csv') ? parseCsv(await res.text()) : await res.json();
  return VALIDATORS[name] ? VALIDATORS[name](parsed) : parsed;
}

const keyOf = (name) => name.replace(/\.(csv|json)$/, '');

/**
 * Loads one data file, for a page outside the dashboard's frame that shows a little of it.
 * `status` is 'loading', then 'ready' or 'failed'; `data` is null unless the file loaded and passed its check.
 */
export function useFile(name) {
  const [state, setState] = useState({ status: 'loading', data: null });
  useEffect(() => {
    let cancelled = false;
    loadFile(name)
      .then((data) => ({ status: 'ready', data }), () => ({ status: 'failed', data: null }))
      .then((loaded) => { if (!cancelled) setState(loaded); });
    return () => { cancelled = true; };
  }, [name]);
  return state;
}

/**
 * Loads the manifest and every data file, from the published files or, with `base` (the control room on a build with
 * the review API), live from the API. A file that fails to load or fails its schema check is
 * reported in `errors` and left undefined, so its panels show an error state instead of guessing (fail closed).
 */
export function useDashboardData(base = null) {
  const [state, setState] = useState({ status: 'loading', manifest: null, data: {}, errors: {}, attemptedAt: null });
  const [tick, setTick] = useState(0); // the control room bumps it after a decision, so the page shows the change at once
  const pending = useRef([]); // resolvers of reload() calls, settled once the load they triggered has set its state

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const from = base ?? BASE;
      const manifest = await loadFile('manifest.json', from).catch(() => null);
      const results = await Promise.allSettled(DATA_FILES.map((name) => loadFile(name, from)));
      if (cancelled) return;
      const data = {};
      const errors = {};
      results.forEach((r, i) => {
        const key = keyOf(DATA_FILES[i]);
        if (r.status === 'fulfilled') data[key] = r.value;
        else errors[key] = r.reason?.message ?? 'Failed to load';
      });
      setState({ status: 'ready', manifest, data, errors, attemptedAt: Date.now() });
      pending.current.splice(0).forEach((resolve) => resolve());
    })();
    return () => { cancelled = true; };
  }, [tick, base]);

  const reload = useCallback(() => new Promise((resolve) => { pending.current.push(resolve); setTick((n) => n + 1); }), []);
  return { ...state, reload };
}
