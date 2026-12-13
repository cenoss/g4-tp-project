// The control-room access gate (pure). vite.config.js imports this in Node to hash REVIEW_ACCESS_CODE at build or
// dev start; the browser hashes what the analyst types with Web Crypto and compares. Only the hash reaches the site.
// This is a courtesy lock, not protection: the hash ships in the bundle and can be tried offline.
// No browser globals at module top level (Node imports it).

/** Fixed domain-separation prefix. Not a secret; it only stops generic precomputed tables. */
export const GATE_CONTEXT = 'et-lighthouse/review-room/v1\n';
/** sessionStorage key holding the expected hash once unlocked (a rotated code no longer matches, so it re-locks). */
export const GATE_KEY = 'psd.review.gate.v1';

/** Same rule at build and in the browser: NFC, trimmed, case-sensitive, inner spaces kept. */
export const normalizeCode = (s) => String(s ?? '').normalize('NFC').trim();

/** The only way to build hash input. */
export const gateMaterial = (code) => GATE_CONTEXT + normalizeCode(code);

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

/** SHA-256 of UTF-8 text, lowercase hex (64 chars), with Web Crypto. */
export async function digestHex(text, subtle = globalThis.crypto?.subtle) {
  const buf = await subtle.digest('SHA-256', new TextEncoder().encode(text));
  return hex(buf);
}

/**
 * Checks a typed code against the expected hash. Returns 'ok' | 'wrong' | 'empty' | 'unsupported' | 'disabled'.
 * Never returns 'ok' without a matching digest; an insecure context (no crypto.subtle) fails closed.
 */
export async function checkCode(input, expected, options = {}) {
  const subtle = 'subtle' in options ? options.subtle : globalThis.crypto?.subtle; // an explicit undefined means "not available"
  if (!expected) return 'disabled';
  const code = normalizeCode(input);
  if (!code) return 'empty';
  if (!subtle) return 'unsupported';
  try {
    const got = await digestHex(gateMaterial(code), subtle);
    return got === expected ? 'ok' : 'wrong';
  } catch {
    return 'unsupported';
  }
}

/** Web Crypto digest is available only in a secure context (https or localhost). */
export const gateSupported = (g = globalThis) => !!g?.crypto?.subtle && g.isSecureContext !== false;

/** Storage helpers take the storage object, so tests can pass a fake or a throwing one. */
export function readStored(storage) {
  try { return storage?.getItem(GATE_KEY) ?? null; } catch { return null; }
}
export const readUnlocked = (storage, expected) => !!expected && readStored(storage) === expected;
/** A different hash is stored: the code was rotated since this browser unlocked. */
export const wasRotated = (storage, expected) => { const s = readStored(storage); return !!expected && !!s && s !== expected; };
export function writeUnlocked(storage, expected) {
  try { storage.setItem(GATE_KEY, expected); return { persisted: true }; } catch { return { persisted: false }; }
}
export function clearUnlocked(storage) {
  try { storage?.removeItem(GATE_KEY); } catch { /* storage unavailable */ }
}
