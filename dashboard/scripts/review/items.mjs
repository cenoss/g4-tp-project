// The review rules (PRD §3.4 H3/H4): what can be reviewed, and what each decision does to an item.
// The rules themselves are in src/lib/reviewRules.js (ported to Python in backend/app/rules.py); this file adds the local file store.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { PATHS } from '../collect/config.mjs';
import { rebuildManifest } from './lib.mjs';

import { REVIEWERS } from '../../src/lib/reviewers.js';
import { FULL_REVIEW, KINDS, ReviewError, applyDecision as applyRule, clearApprovals, findRecord, itemId, parseApprovals, parseId, reviewState } from '../../src/lib/reviewRules.js';
export { FULL_REVIEW, KINDS, REVIEWERS, ReviewError, clearApprovals, itemId, parseId, reviewState };
/**
 * How many members must approve before an item counts as approved: REQUIRED_APPROVALS in dashboard/.env, default 2.
 * 1 is for a night when only one member can review; the site then says "second review pending" until a second member signs.
 */
export const approvalsNeeded = () => parseApprovals(process.env.REQUIRED_APPROVALS);

/** Applies one decision with the local approval setting. */
export const applyDecision = (kind, record, decision) => applyRule(kind, record, decision, { required: approvalsNeeded() });

export const dataPath = (name) => join(PATHS.verified, name);
export function readJson(name) {
  const p = dataPath(name);
  return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
}
/** Temp file in the same folder, then rename: a reader never sees half a file. */
export function writeJsonAtomic(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(data, null, 2)}\n`);
  renameSync(tmp, path);
}

/** The record an item id names, with the records of its file. */
export function locate(id) {
  const { kind } = parseId(id);
  const rows = readJson(KINDS[kind].file);
  return { ...findRecord(id, rows), rows };
}
/** Decides one item, writes its file atomically and rebuilds manifest.json. Returns what the server logs. */
export function decide({ reviewer, id, action, note }) {
  const { kind, spec, rows, record } = locate(id);
  const result = applyDecision(kind, record, { reviewer, action, note });
  writeJsonAtomic(dataPath(spec.file), rows);
  rebuildManifest();
  return { kind, id, record, ...result };
}
