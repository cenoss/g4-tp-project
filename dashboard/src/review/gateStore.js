import { useSyncExternalStore } from 'react';
import { clearUnlocked, readUnlocked, wasRotated, writeUnlocked } from '../lib/gate.js';
import { REVIEW_GATE } from './gateConfig.js';
import { REVIEWERS } from '../lib/reviewers.js';

// Unlock state for this browser session: sessionStorage['psd.review.gate.v1'] holds the expected hash (so a rotated code
// re-locks), with an in-memory fallback when storage is blocked (G4: the room opens, a reload asks again).
// The analyst named at the gate is the room's identity for the session: sessionStorage[SESSION_KEY].reviewer.
export const SESSION_KEY = 'psd.review.session.v1';
let memory = null;
let memoryAnalyst = '';
let persisted = true;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const store = () => { try { return window.sessionStorage; } catch { return null; } };

const readSession = () => { try { return JSON.parse(store()?.getItem(SESSION_KEY) ?? 'null') ?? {}; } catch { return {}; } };
/** The analyst who unlocked the room (stored name, else the in-memory one when storage is blocked). */
export const analystName = () => { const n = readSession().reviewer || memoryAnalyst; return REVIEWERS.includes(n) ? n : ''; };
/** Unlocked means: the code matched in this session and an analyst is named. */
export const isUnlocked = () => !!REVIEW_GATE && (memory === REVIEW_GATE || readUnlocked(store(), REVIEW_GATE)) && !!analystName();
export const isPersisted = () => persisted;
export const codeRotated = () => wasRotated(store(), REVIEW_GATE);

export function unlock(hash = REVIEW_GATE, analyst = '') {
  memory = hash;
  memoryAnalyst = analyst;
  // A different analyst starts a fresh session: the previous one's PIN is not carried over.
  const prev = readSession();
  try { store()?.setItem(SESSION_KEY, JSON.stringify(prev.reviewer === analyst ? { ...prev, reviewer: analyst } : { reviewer: analyst })); } catch { /* storage unavailable */ }
  const r = writeUnlocked(store(), hash);
  persisted = r.persisted;
  emit();
  return r;
}

/** Clears the unlock and the stored PIN (the analyst name stays only to prefill the gate: it is not a secret). */
export function lock() {
  memory = null;
  memoryAnalyst = '';
  clearUnlocked(store());
  try {
    const s = store();
    const session = JSON.parse(s?.getItem(SESSION_KEY) ?? 'null');
    if (session) s.setItem(SESSION_KEY, JSON.stringify({ reviewer: session.reviewer ?? '' }));
  } catch { /* storage unavailable */ }
  emit();
}

/** The management page the analyst came from (App stores it on entering the room), else Harbor. */
export const RETURN_KEY = 'psd.review.return';
export function returnHash() {
  try { const h = window.sessionStorage.getItem(RETURN_KEY); return h && h.startsWith('#/') && !h.startsWith('#/review') ? h : '#/harbor'; } catch { return '#/harbor'; }
}
export function rememberReturn(hash) {
  try { window.sessionStorage.setItem(RETURN_KEY, hash); } catch { /* storage unavailable */ }
}

function subscribe(cb) {
  listeners.add(cb);
  window.addEventListener('storage', cb);
  return () => { listeners.delete(cb); window.removeEventListener('storage', cb); };
}

/** True when the room is unlocked in this browser session; re-renders on unlock, lock and storage changes. */
export const useUnlocked = () => useSyncExternalStore(subscribe, isUnlocked, () => false);
/** The analyst named at the gate; '' while locked. */
export const useAnalyst = () => useSyncExternalStore(subscribe, () => (isUnlocked() ? analystName() : ''), () => '');
/** The last analyst named in this browser session (prefills the gate). */
export const lastAnalyst = () => { const n = readSession().reviewer; return REVIEWERS.includes(n) ? n : ''; };
