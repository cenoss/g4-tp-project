// node --test src/lib : the access-code gate. Node's createHash (build side) and Web Crypto (browser side) must agree.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { GATE_KEY, checkCode, clearUnlocked, digestHex, gateMaterial, gateSupported, normalizeCode, readUnlocked, wasRotated, writeUnlocked } from './gate.js';

const nodeHash = (c) => createHash('sha256').update(gateMaterial(c), 'utf8').digest('hex');

test('parity: node:crypto and Web Crypto give the same hash for ASCII, CJK and emoji codes', async () => {
  for (const c of ['correct horse battery staple', '審閱室2026', 'lamp 🔦 harbour night']) {
    const a = nodeHash(c);
    const b = await digestHex(gateMaterial(c), globalThis.crypto.subtle);
    assert.equal(a, b);
    assert.match(a, /^[0-9a-f]{64}$/);
  }
});

test('normalizeCode trims, NFC-normalises and is case-sensitive', async () => {
  assert.equal(normalizeCode('  abc  '), 'abc');
  assert.equal(nodeHash('café'), nodeHash('café')); // composed and decomposed é
  assert.notEqual(nodeHash('Code'), nodeHash('code'));
  assert.notEqual(nodeHash('a b'), nodeHash('ab')); // inner spaces count
});

test('checkCode: ok, wrong, empty without hashing, unsupported, throwing digest, disabled; none of the failures is ok', async () => {
  const expected = nodeHash('right one here');
  assert.equal(await checkCode('right one here', expected), 'ok');
  assert.equal(await checkCode('  right one here ', expected), 'ok');
  assert.equal(await checkCode('wrong', expected), 'wrong');
  let called = 0;
  const spy = { digest: (...a) => { called += 1; return globalThis.crypto.subtle.digest(...a); } };
  assert.equal(await checkCode('', expected, { subtle: spy }), 'empty');
  assert.equal(await checkCode('   ', expected, { subtle: spy }), 'empty');
  assert.equal(called, 0);
  assert.equal(await checkCode('right one here', expected, { subtle: undefined }), 'unsupported');
  assert.equal(await checkCode('right one here', expected, { subtle: { digest: () => { throw new Error('no'); } } }), 'unsupported');
  assert.equal(await checkCode('right one here', null), 'disabled');
});

test('gateSupported needs crypto.subtle and a secure context', () => {
  assert.equal(gateSupported({ crypto: { subtle: {} }, isSecureContext: true }), true);
  assert.equal(gateSupported({ crypto: {}, isSecureContext: true }), false);
  assert.equal(gateSupported({ crypto: { subtle: {} }, isSecureContext: false }), false);
});

test('storage: matching hash unlocks, a rotated hash locks, a throwing storage locks and does not persist', () => {
  const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
  const s = mem();
  const h = nodeHash('x'.repeat(20));
  assert.equal(readUnlocked(s, h), false);
  assert.deepEqual(writeUnlocked(s, h), { persisted: true });
  assert.equal(readUnlocked(s, h), true);
  assert.equal(s.getItem(GATE_KEY), h);
  const rotated = nodeHash('y'.repeat(20));
  assert.equal(readUnlocked(s, rotated), false);
  assert.equal(wasRotated(s, rotated), true);
  clearUnlocked(s);
  assert.equal(readUnlocked(s, h), false);
  const broken = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); }, removeItem: () => { throw new Error('blocked'); } };
  assert.equal(readUnlocked(broken, h), false);
  assert.deepEqual(writeUnlocked(broken, h), { persisted: false });
  assert.doesNotThrow(() => clearUnlocked(broken));
});

test('the hash never contains the plain code', () => {
  const code = 'abcdefabcdef1234';
  assert.ok(!nodeHash(code).includes(code));
  assert.ok(gateMaterial(code).endsWith(code)); // the material is input only, never stored or emitted
});
