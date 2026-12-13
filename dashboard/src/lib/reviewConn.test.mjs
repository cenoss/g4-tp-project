// node --test src/lib : the room's connection and session state machine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PUBLISHED, canRun, canWrite, connReducer, dockFor, halted, hasPendingRevision, initialConn, lockReason, roomState } from './reviewConn.js';

const status = (extra = {}) => ({ ok: true, reviewers: ['Peter', 'Adam'], required: 2, running: null, halted: false, ...extra });
const run = (s, ...evs) => evs.reduce(connReducer, s);
const ctx = { reviewer: 'Adam' };

test('probing → online; online → offline locks writing in the same state; WRITE_NET_FAIL does the same', () => {
  let s = run(initialConn(), { type: 'PROBE_OK', status: status() }, { type: 'SESSION_OK' });
  assert.equal(s.conn, 'online');
  assert.equal(canWrite(s, ctx), true);
  const off = connReducer(s, { type: 'PROBE_FAIL' });
  assert.equal(off.conn, 'offline'); assert.equal(canWrite(off, ctx), false); assert.equal(lockReason(off, ctx), 'offline');
  const net = connReducer(s, { type: 'WRITE_NET_FAIL' });
  assert.equal(canWrite(net, ctx), false);
});

test('offline → PROBE_OK keeps the session, but writing waits for SESSION_OK when the session is re-checked', () => {
  let s = run(initialConn(), { type: 'PROBE_OK', status: status() }, { type: 'SESSION_OK' }, { type: 'PROBE_FAIL' });
  s = run(s, { type: 'PROBE_OK', status: status() }, { type: 'SESSION_CHECK' });
  assert.equal(s.session, 'checking');
  assert.equal(canWrite(s, ctx), false);
  s = connReducer(s, { type: 'SESSION_OK' });
  assert.equal(canWrite(s, ctx), true);
});

test('SESSION_REJECTED gives lockReason pin_rejected', () => {
  const s = run(initialConn(), { type: 'PROBE_OK', status: status() }, { type: 'SESSION_REJECTED' });
  assert.equal(lockReason(s, ctx), 'pin_rejected');
  assert.equal(canWrite(s, ctx), false);
});

test('roomState: published B, offline/probing A1, online signed out A0, signed in A', () => {
  assert.equal(roomState(initialConn('published')), 'B');
  assert.equal(roomState(initialConn()), 'A1');
  assert.equal(roomState(run(initialConn(), { type: 'PROBE_FAIL' })), 'A1');
  const on = run(initialConn(), { type: 'PROBE_OK', status: status() });
  assert.equal(roomState(on), 'A0');
  assert.equal(roomState(connReducer(on, { type: 'SESSION_OK' })), 'A');
  assert.equal(lockReason(initialConn(), ctx), 'checking');
  assert.equal(lockReason(initialConn('published'), ctx), 'published');
});

test('halted blocks canRun but not canWrite; a running job blocks canRun; sample mode blocks canWrite', () => {
  const s = run(initialConn(), { type: 'PROBE_OK', status: status({ halted: true }) }, { type: 'SESSION_OK' });
  assert.equal(halted(s), true); assert.equal(canWrite(s, ctx), true); assert.equal(canRun(s, ctx), false);
  const r = run(initialConn(), { type: 'PROBE_OK', status: status({ running: 'J-1' }) }, { type: 'SESSION_OK' });
  assert.equal(canRun(r, ctx), false);
  const ok = run(initialConn(), { type: 'PROBE_OK', status: status() }, { type: 'SESSION_OK' });
  assert.equal(canRun(ok, ctx), true);
  assert.equal(canWrite(ok, { reviewer: 'Adam', isSample: true }), false);
  assert.equal(lockReason(ok, { reviewer: 'Adam', isSample: true }), 'sample');
  assert.equal(canWrite(ok, { reviewer: '' }), false);
  assert.equal(PUBLISHED.canWrite, false);
});

test('dock: first, second, mine, done, rejected, pending revision (R1), A0, read-only', () => {
  const item = (approvals, bucket, extra = {}) => ({ id: 'rec:REC-1', bucket, approvals, record: { approved_date: '2026-12-06' }, ...extra });
  assert.deepEqual(dockFor(item([], 'first'), ctx).line.key, 'dockFirst');
  assert.equal(dockFor(item(['Peter'], 'second'), ctx).line.key, 'dockSecond');
  const mine = dockFor(item(['Adam'], 'second'), ctx);
  assert.deepEqual([mine.approve, mine.changes, mine.reject, mine.line.key], ['off', 'on', 'on', 'lockMine']);
  const done = dockFor(item(['Peter', 'Bella'], 'done'), ctx);
  assert.deepEqual([done.approve, done.changes, done.reject], ['hidden', 'on', 'hidden']);
  const rej = dockFor(item([], 'rejected'), ctx);
  assert.deepEqual([rej.approve, rej.changes, rej.reject, rej.line.key], ['hidden', 'on', 'hidden', 'lockRejected']);
  const jobs = [{ type: 'revise', item: 'rec:REC-1', status: 'queued' }];
  assert.equal(hasPendingRevision('rec:REC-1', jobs), true);
  const pend = dockFor(item([], 'changes'), { ...ctx, jobs });
  assert.deepEqual([pend.approve, pend.changes, pend.reject, pend.line.key], ['hidden', 'hidden', 'on', 'lockAgentPending']);
  const failed = dockFor(item([], 'changes'), { ...ctx, jobs: [{ ...jobs[0], status: 'failed' }] });
  assert.equal(failed.approve, 'on'); // the job is over: Approve and Reject come back
  const a0 = dockFor(item([], 'first'), { reviewer: '', lock: 'signed_out' });
  assert.deepEqual([a0.approve, a0.changes, a0.reject, a0.line.key, a0.line.signIn], ['off', 'off', 'off', 'lockSignedOut', true]);
  assert.equal(dockFor(item([], 'first'), { lock: 'pin_rejected' }).line.key, 'lockPinRejected');
  assert.equal(dockFor(item([], 'first'), { lock: 'offline' }).mode, 'readonly');
  assert.equal(dockFor(item([], 'first'), { lock: 'published' }).mode, 'readonly');
});
