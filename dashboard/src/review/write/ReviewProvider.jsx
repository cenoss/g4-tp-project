import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useI18n } from '../../lib/i18n.jsx';
import { useDash } from '../../lib/dash.js';
import { answer } from '../../lib/inboxDraft.js';
import { canRun, canWrite, connReducer, halted, initialConn, lockReason, roomState } from '../../lib/reviewConn.js';
import { ReviewContext, useLive } from '../context.js';
import { SESSION_KEY } from '../gateStore.js';
import { REVIEW_API } from '../gateConfig.js';
import { call } from './api.js';

const TICK_MS = 3000;
const readSession = () => { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)) ?? {}; } catch { return {}; } };
const writeSession = (s) => { try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } };
// What a write sends: the review API's token, or the local server's team PIN.
const credsOf = (sess) => (sess.token ? { token: sess.token } : { pin: sess.pin });
const AGENT_KEY = { 'evidence-analyst': 'agentNameEvidence', 'research-synthesist': 'agentNameSynthesist', 'business-strategist': 'agentNameStrategist', npm: 'agentNpm' };

/**
 * The control room's one poller and every write (dev only). GET /status every 3 s while the tab is visible (2.5 s
 * timeout; one failure means offline), plus GET /jobs while online. Announces transitions only, never an unchanged state.
 */
export default function ReviewProvider({ reload, onDataChanged, children }) {
  const { t } = useI18n();
  const { isSample } = useDash();
  const { announce } = useLive();
  const [s, dispatch] = useReducer(connReducer, undefined, () => initialConn('local'));
  const [session, setSession] = useState(readSession); // { reviewer, token } (review API) or { reviewer, pin } (local server), this browser session only
  const [jobsState, setJobsState] = useState(null); // { jobs, running, halted } from GET /jobs
  const [inboxCount, setInboxCount] = useState(null);
  const [inboxEpoch, setInboxEpoch] = useState(0);
  const ref = useRef({});
  ref.current = { s, session, jobsState, t, reload, onDataChanged, announce };
  const inFlight = useRef(false);
  const sessionChecked = useRef(false);

  const agentName = useCallback((a) => t(AGENT_KEY[a] ?? a), [t]);

  // With `password` (review API) it signs in and returns the token; otherwise it checks the stored credentials.
  const checkSession = useCallback(async (reviewer, creds, { silent = false, password } = {}) => {
    dispatch({ type: 'SESSION_CHECK' });
    try {
      const r = await call('/session', { method: 'POST', body: password ? { reviewer, password } : { reviewer }, ...creds, timeout: 15000 });
      dispatch({ type: 'SESSION_OK' });
      return { ok: true, token: r?.token };
    } catch (e) {
      if (e.code === 'pin_wrong') dispatch({ type: 'SESSION_REJECTED' });
      else if (e.net) { dispatch({ type: 'WRITE_NET_FAIL' }); dispatch({ type: 'SIGN_OUT' }); }
      else dispatch({ type: 'SIGN_OUT' });
      if (!silent) throw e;
      return { ok: false, code: e.code };
    }
  }, []);

  const loadInboxCount = useCallback(() => call('/inbox').then((x) => setInboxCount((x.rows ?? []).filter((r) => answer(r.ok) === '').length), () => {}), []);

  // Job transitions: announce once, and reload the data when a job leaves "running".
  const onJobs = useCallback((next) => {
    const { jobsState: prev, t: tr, announce: say } = ref.current;
    setJobsState(next);
    if (!prev) return;
    const before = new Map(prev.jobs.map((j) => [j.id, j]));
    for (const j of next.jobs) {
      const old = before.get(j.id);
      if (!old || old.status === j.status) continue;
      const who = agentName(j.agent);
      if (j.status === 'running') say(tr('liveJobRunning', { agent: who }));
      else if (j.status === 'done') say(j.type === 'revise' ? tr(j.changed?.length ? 'liveJobRevised' : 'liveJobNoChange', { agent: who, item: j.item?.split(':').slice(1).join(' ') }) : tr('liveJobDone', { agent: who }));
      else if (j.status === 'failed') say(tr('liveJobFailed', { agent: who }));
      else if (j.status === 'stopped_limit') say(tr('connHalted'));
    }
    if (prev.running && prev.running !== next.running) {
      const finished = next.jobs.find((j) => j.id === prev.running);
      Promise.resolve(ref.current.reload?.()).then(() => ref.current.onDataChanged?.());
      if (finished?.type === 'script') setInboxEpoch((n) => n + 1);
    }
  }, [agentName]);

  const tick = useCallback(async () => {
    if (typeof document !== 'undefined' && document.hidden) return;
    if (inFlight.current) return;
    inFlight.current = true;
    const { s: cur, session: sess, t: tr, announce: say } = ref.current;
    try {
      const status = await call('/status');
      if (!status?.ok) throw new Error('bad status');
      dispatch({ type: 'PROBE_OK', status });
      if (cur.conn === 'offline') say(tr('connBack'));
      if (cur.server && !cur.server.halted && status.halted) say(tr('connHalted'));
      const firstOnline = cur.conn !== 'online';
      call('/jobs').then(onJobs, () => {});
      if (firstOnline) {
        loadInboxCount();
        if (sess.reviewer && (sess.pin || sess.token) && (!sessionChecked.current || cur.conn === 'offline')) { sessionChecked.current = true; checkSession(sess.reviewer, credsOf(sess), { silent: true }); }
      }
    } catch {
      if (cur.conn === 'online') say(tr('connLost'));
      dispatch({ type: 'PROBE_FAIL' });
    } finally {
      inFlight.current = false;
    }
  }, [checkSession, loadInboxCount, onJobs]);

  useEffect(() => {
    tick();
    const id = setInterval(tick, TICK_MS);
    const onVisible = () => { if (!document.hidden) tick(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', tick); };
  }, [tick]);

  useEffect(() => { if (inboxEpoch) loadInboxCount(); }, [inboxEpoch, loadInboxCount]);

  /** One write. A network error drops the room to A1 at once; a 401 marks the PIN rejected. The caller keeps its text. */
  const post = useCallback(async (path, body) => {
    try {
      return await call(path, { method: 'POST', body, ...credsOf(ref.current.session) });
    } catch (e) {
      if (e.net) dispatch({ type: 'WRITE_NET_FAIL' });
      if (e.code === 'pin_wrong') dispatch({ type: 'SESSION_REJECTED' });
      throw e;
    } finally {
      setTimeout(tick, 0);
    }
  }, [tick]);

  const value = useMemo(() => {
    const reviewer = s.session === 'signed_in' || s.session === 'checking' || s.session === 'pin_rejected' ? session.reviewer ?? '' : '';
    const ctx = { isSample, reviewer };
    return {
      mode: 'local', conn: s.conn, server: s.server, session: s.session, lastCheckAt: s.lastCheckAt,
      roomState: roomState(s), halted: halted(s), canWrite: canWrite(s, ctx), canRun: canRun(s, ctx), lockReason: lockReason(s, ctx),
      reviewer, storedReviewer: session.reviewer ?? '', isSample,
      jobs: jobsState?.jobs ?? null, running: jobsState?.running ?? s.server?.running ?? null,
      inboxCount, inboxEpoch, setInboxCount, agentName,
      retry: tick,
      signIn: async (name, secret) => {
        // Review API: a password per reviewer, exchanged for a token (the password is never stored). Local: the team PIN.
        const r = REVIEW_API ? await checkSession(name, {}, { password: secret }) : await checkSession(name, { pin: secret });
        const next = REVIEW_API ? { reviewer: name, token: r.token } : { reviewer: name, pin: secret };
        writeSession(next); setSession(next);
        announce(t(s.session === 'signed_in' && session.reviewer !== name ? 'liveSwitched' : 'liveSignedIn', { who: name }));
      },
      signOut: () => { const next = { reviewer: session.reviewer ?? '' }; writeSession(next); setSession(next); dispatch({ type: 'SIGN_OUT' }); announce(t('liveSignedOut')); },
      decide: async (id, action, note) => {
        const r = await post('/decide', { reviewer: session.reviewer, id, action, note });
        await reload?.();
        onDataChanged?.();
        return r;
      },
      runJob: (id) => post(`/jobs/${id}/run`, {}),
      freshRun: (agent) => post('/runs', { agent, reviewer: session.reviewer }),
      runScript: (script) => post('/scripts', { script, reviewer: session.reviewer }),
      saveInbox: (rows) => post('/inbox/save', { rows }),
      // Manual records typed in the room: the review API only (on the Mac they go in data_inbox/manual_records.csv).
      canAddManual: !!REVIEW_API,
      addManual: (record) => post('/inbox/manual', { record }),
      canUpload: !!REVIEW_API,
      uploadInbox: (file) => post('/inbox/upload', file),
      loadInbox: () => call('/inbox'),
      announce,
    };
  }, [s, session, jobsState, inboxCount, inboxEpoch, isSample, tick, checkSession, post, reload, onDataChanged, announce, agentName, t]);

  return <ReviewContext.Provider value={value}>{children}</ReviewContext.Provider>;
}
