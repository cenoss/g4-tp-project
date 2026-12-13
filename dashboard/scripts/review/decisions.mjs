// The published decisions history (data/decisions.json): data_staging/decisions_log.csv without its notes.
// Written to public/data by the review server after each decision; served live in dev when the room is on.
// Imports nothing from items.mjs or collect/config.mjs: those load .env and validate settings inside Vite's config process.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Papa from 'papaparse';

const DASHBOARD = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const DECISIONS = ['approve', 'reject', 'request_changes', 'revised', 'apply-review'];
export const REVIEWER_PATTERN = /^[A-Za-z][A-Za-z-]{0,39}$/; // a first name or an agent slug
const ITEM_PATTERN = /^(verdict|outlet|rec|brief):[^\s,]{1,80}$/;
const JOB_PATTERN = /^J-[\dA-Za-z-]+/;

/** CSV text → { generated, complete: false, rows: [{ time, reviewer, item, decision, job }], dropped }. The note column is never output. */
export function publishDecisions(csvText, now = new Date()) {
  const text = String(csvText ?? '').trim();
  const parsed = text ? Papa.parse(text, { header: true, skipEmptyLines: true }).data : [];
  const rows = [];
  let dropped = 0;
  for (const r of parsed) {
    const time = String(r.time ?? '').trim();
    const reviewer = String(r.reviewer ?? '').trim();
    const item = String(r.item_id ?? '').trim();
    const decision = String(r.decision ?? '').trim();
    const ok = time && !Number.isNaN(Date.parse(time)) && DECISIONS.includes(decision) && REVIEWER_PATTERN.test(reviewer)
      && (ITEM_PATTERN.test(item) || item === 'inbox');
    if (!ok) { dropped += 1; continue; }
    const job = decision === 'revised' || decision === 'apply-review' ? (JOB_PATTERN.exec(String(r.note ?? '').trim())?.[0] ?? null) : null;
    rows.push({ time: new Date(time).toISOString(), reviewer, item, decision, job });
  }
  return { generated: now.toISOString(), complete: false, rows, dropped };
}

export const decisionsCsvPath = (staging) => {
  const dir = staging ? (isAbsolute(staging) ? staging : resolve(DASHBOARD, staging)) : join(DASHBOARD, '..', 'data_staging');
  return join(dir, 'decisions_log.csv');
};
const readLog = (staging) => { const p = decisionsCsvPath(staging); return existsSync(p) ? readFileSync(p, 'utf8') : ''; };
export const decisionsJson = (staging) => `${JSON.stringify(publishDecisions(readLog(staging)), null, 2)}\n`;

/**
 * Vite plugin (dev only): serves /data/decisions.json live from the local CSV, so the room sees each decision at once.
 * The build ships the committed notes-free copy, public/data/decisions.json, which the review server rewrites after every
 * logged decision (the CSV itself is untracked: its notes stay on the machine).
 */
export function decisionsPlugin({ enabled = false, staging } = {}) {
  return {
    name: 'review-decisions',
    configureServer(server) {
      if (!enabled) return;
      server.middlewares.use((req, res, next) => {
        if (!/\/data\/decisions\.json(\?.*)?$/.test(req.url ?? '')) return next();
        try {
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.setHeader('cache-control', 'no-store');
          res.end(decisionsJson(staging)); // re-read on every request
        } catch (e) { next(e); }
      });
    },
  };
}
