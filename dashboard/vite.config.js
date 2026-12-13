import { createHash } from 'node:crypto';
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
  return {
    plugins: [react(), tailwindcss(), decisionsPlugin({ enabled: !!gate, staging: env.ETL_STAGING })],
    base: './',
    define: { __REVIEW_GATE__: JSON.stringify(gate) },
    // Control room (dev only): the page reaches the local review server through this proxy. The built site never calls it.
    server: { proxy: { '/review-api': { target: `http://127.0.0.1:${env.REVIEW_PORT || 39217}`, rewrite: (p) => p.replace(/^\/review-api/, '/api') } } },
  };
});
