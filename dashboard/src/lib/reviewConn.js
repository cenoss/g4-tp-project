// Connection and session state of the control room (pure). The dev-only provider feeds it probe results; the published
// room uses the static PUBLISHED value. Every write control reads canWrite / lockReason, so they all lock in one commit.

export const initialConn = (mode = 'local') => ({
  mode, conn: mode === 'published' ? 'published' : 'probing', server: null, session: 'signed_out', lastOkAt: null, lastCheckAt: null,
});

export function connReducer(s, ev) {
  switch (ev.type) {
    case 'PROBE_OK': return { ...s, conn: 'online', server: ev.status, lastOkAt: ev.at ?? Date.now(), lastCheckAt: ev.at ?? Date.now() };
    case 'PROBE_FAIL':
    case 'WRITE_NET_FAIL': return { ...s, conn: 'offline', server: null, lastCheckAt: ev.at ?? Date.now() };
    case 'PROBING': return s.conn === 'offline' ? s : { ...s, conn: 'probing' };
    case 'SESSION_CHECK': return { ...s, session: 'checking' };
    case 'SESSION_OK': return { ...s, session: 'signed_in' };
    case 'SESSION_REJECTED': return { ...s, session: 'pin_rejected' };
    case 'SIGN_OUT': return { ...s, session: 'signed_out' };
    default: return s;
  }
}

/** B published · A1 not reachable (or still checking) · A0 connected, not signed in · A signed in. */
export const roomState = (s) => (s.mode === 'published' ? 'B' : s.conn !== 'online' ? 'A1' : s.session === 'signed_in' ? 'A' : 'A0');
/** A2 is a flag on A/A0: the Claude Pro limit stopped the runner until a restart. */
export const halted = (s) => s.conn === 'online' && !!s.server?.halted;
export const canWrite = (s, { isSample = false, reviewer = '' } = {}) => s.mode === 'local' && s.conn === 'online'
  && s.session === 'signed_in' && !!reviewer && !isSample;
export const canRun = (s, ctx) => canWrite(s, ctx) && !halted(s) && !s.server?.running;

/** Why writing is locked right now, or null. Drives the visible reason next to every locked action. */
export function lockReason(s, { isSample = false, reviewer = '' } = {}) {
  if (s.mode === 'published') return 'published';
  if (isSample) return 'sample';
  if (s.conn === 'offline') return 'offline';
  if (s.conn !== 'online') return 'checking';
  if (s.session === 'pin_rejected') return 'pin_rejected';
  if (s.session !== 'signed_in' || !reviewer) return 'signed_out';
  return null;
}
export const LOCK_KEY = {
  published: 'lockPublished', sample: 'lockSample', offline: 'lockOffline', checking: 'lockChecking',
  pin_rejected: 'lockPinRejected', signed_out: 'lockSignedOut', agent_pending: 'lockAgentPending',
};

/** A revise job for this item is queued or running (R1: approving now would be undone by the revision). */
export const hasPendingRevision = (itemId, jobs) => (jobs ?? []).some((j) => j.type === 'revise' && j.item === itemId && (j.status === 'queued' || j.status === 'running'));

/**
 * The decision dock for one item (02 §6.1 + R1). Buttons are 'on', 'off' (disabled, reason on line 2) or 'hidden'.
 * mode 'readonly' means no buttons at all (A1, B, sample, checking): the dock becomes a read-only footer.
 */
export function dockFor(item, { reviewer = '', lock = null, jobs = null } = {}) {
  if (!item) return { mode: 'none' };
  if (lock && !['signed_out', 'pin_rejected'].includes(lock)) return { mode: 'readonly', line: { key: LOCK_KEY[lock] ?? 'lockPublished', icon: 'eye' } };
  const pending = hasPendingRevision(item.id, jobs);
  const bucket = item.bucket;
  const mine = !!reviewer && item.approvals.includes(reviewer);
  let approve = 'on', changes = 'on', reject = 'on', line;
  if (bucket === 'done') { approve = 'hidden'; reject = 'hidden'; line = { key: 'dockFull', vars: { names: item.approvals.join(', ') }, icon: 'check' }; }
  else if (bucket === 'rejected') { approve = 'hidden'; reject = 'hidden'; line = { key: 'lockRejected', icon: 'lock' }; }
  else if (pending) { approve = 'hidden'; changes = 'hidden'; line = { key: 'lockAgentPending', icon: 'bot' }; }
  else if (mine) { approve = 'off'; line = { key: 'lockMine', vars: { date: item.record.approved_date ?? '' }, icon: 'lock' }; }
  else if (item.approvals.length === 1) line = { key: 'dockSecond', vars: { who: reviewer }, icon: 'info' };
  else line = { key: 'dockFirst', vars: { who: reviewer }, icon: 'info' };
  if (lock) { // A0 or a rejected PIN: the controls show, disabled, because one step (sign in) makes them usable
    const off = (v) => (v === 'hidden' ? v : 'off');
    return { mode: 'buttons', approve: off(approve), changes: off(changes), reject: off(reject), line: { key: LOCK_KEY[lock], icon: 'login', signIn: true } };
  }
  return { mode: 'buttons', approve, changes, reject, line };
}

/** The value the published room (and any non-dev build) uses. Read-only components read only these fields. */
export const PUBLISHED = Object.freeze({
  mode: 'published', conn: 'published', roomState: 'B', halted: false, canWrite: false, canRun: false, lockReason: 'published',
  server: null, jobs: null, reviewer: '', inboxCount: null, lastCheckAt: null, announce: () => {},
});
