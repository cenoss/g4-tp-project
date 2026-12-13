// node --test src/lib : every error code has a message in both languages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ERROR_CODES, errorKey } from './reviewErrors.js';

test('every ERROR_CODES entry has err_<code> in both dictionaries', () => {
  // i18n.jsx imports React, so it is read as text: each key must occur at least twice (en and zh).
  const text = readFileSync(new URL('./i18n.jsx', import.meta.url), 'utf8');
  for (const code of ERROR_CODES) {
    const n = text.split(`err_${code}:`).length - 1;
    assert.ok(n >= 2, `err_${code} appears ${n} time(s)`);
  }
});

test('errorKey maps known codes and falls back to server_error', () => {
  assert.equal(errorKey('pin_wrong'), 'err_pin_wrong');
  assert.equal(errorKey('nope'), 'err_server_error');
  assert.equal(errorKey(undefined), 'err_server_error');
});
