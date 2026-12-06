import { useCallback, useEffect, useMemo, useState } from 'react';
import { ReviewContext } from './context.js';

// Reaches the local review server through the dev server's /review-api proxy. Review mode is on only when it answers.
const API = '/review-api';
const KEY = 'psd.review.session.v1';
const readSession = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) ?? {}; } catch { return {}; } };

export async function call(path, { method = 'GET', body, pin } = {}) {
  const res = await fetch(API + path, {
    method, cache: 'no-store',
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(pin ? { 'x-review-pin': pin } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? `${res.status} ${res.statusText}`);
  return json;
}

export default function ReviewProvider({ reload, children }) {
  const [server, setServer] = useState(null); // null until the server answers
  const [session, setSession] = useState(readSession); // reviewer and PIN: kept for this browser session only
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(session)); } catch { /* storage unavailable */ } }, [session]);

  useEffect(() => {
    let live = true;
    call('/status').then((s) => live && setServer(s), () => live && setServer(null));
    return () => { live = false; };
  }, []);

  const post = useCallback((path, body) => call(path, { method: 'POST', body, pin: session.pin }), [session.pin]);
  const value = useMemo(() => (server ? {
    available: true,
    reviewers: server.reviewers,
    required: server.required ?? 2, // REQUIRED_APPROVALS on the server
    reviewer: session.reviewer ?? '',
    pin: session.pin ?? '',
    setReviewer: (reviewer) => setSession((s) => ({ ...s, reviewer })),
    setPin: (pin) => setSession((s) => ({ ...s, pin })),
    ready: !!session.reviewer && !!session.pin,
    /** Sends one decision, then reloads the data so the change shows at once. */
    decide: async (id, action, note) => { const r = await post('/decide', { reviewer: session.reviewer, id, action, note }); await reload(); return r; },
    post, reload,
  } : { available: false }), [server, session, post, reload]);

  return <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>;
}
