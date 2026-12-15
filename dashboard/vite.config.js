import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { gateMaterial, normalizeCode } from './src/lib/gate.js';
import { decisionsPlugin } from './scripts/review/decisions.mjs';

// base './' so the built site works from any static host path (e.g. GitHub Pages project sites).
export default defineConfig(({ mode }) => {
  // .env files plus the real environment (the CI secret wins). Every value stays in this process: only the
  // control-room gate's SHA-256 hash is handed to the site (define below). Never spread `env` into the config.
  const env = loadEnv(mode, import.meta.dirname, '');
  const code = normalizeCode(env.REVIEW_ACCESS_CODE);
  const gate = code ? createHash('sha256').update(gateMaterial(code), 'utf8').digest('hex') : null;
  console.info(`[review] control room ${gate ? 'on' : 'off: REVIEW_ACCESS_CODE is not set'}`);
  if (gate && code.length < 16) console.warn('[review] REVIEW_ACCESS_CODE is short; use a long passphrase (see .env.example)');
  // The review API (backend/) for the room, live site and dev alike. A public https URL (http only for localhost tests),
  // not a secret; unset means read-only on the live site and the local review server in dev.
  const api = gate && /^(https:\/\/[^\s/]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)(\/[^\s]*)?$/.test(env.REVIEW_API_URL ?? '') ? env.REVIEW_API_URL.replace(/\/+$/, '') : null;
  if (gate) console.info(`[review] live decisions ${api ? `on: ${api}` : 'off: REVIEW_API_URL is not set (live room read-only; dev uses the local review server)'}`);
  return {
    plugins: [react(), tailwindcss(), decisionsPlugin({ enabled: !!gate, staging: env.ETL_STAGING, verified: env.ETL_VERIFIED })],
    base: './',
    define: { __REVIEW_GATE__: JSON.stringify(gate), __REVIEW_API__: JSON.stringify(api) },
    // Control room in dev: the page reaches the local review server through this proxy (the live site uses __REVIEW_API__).
    // The Appendices page imports the PRD from the repo root: dev may read that one file, not the rest of the repo.
    server: { fs: { allow: [import.meta.dirname, resolve(import.meta.dirname, '../G4_PRD.md')] }, proxy: { '/review-api': { target: `http://127.0.0.1:${env.REVIEW_PORT || 39217}`, rewrite: (p) => p.replace(/^\/review-api/, '/api') } } },
  };
});
