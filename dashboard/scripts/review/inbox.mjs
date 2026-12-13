// The Inbox page's file work: data_staging/review.csv, where a reviewer marks each staged row Keep (y) or Drop (n).
// Only the reviewer's columns can be written here; the rows themselves come from npm run review.
import { file, readCsv, writeCsv } from '../collect/stage.mjs';
import { REVIEWER_COLUMNS, REVIEW_COLUMNS } from './build-review.mjs';
import { ReviewError } from './items.mjs';

export const readInbox = () => ({ columns: REVIEW_COLUMNS, rows: readCsv(file('review.csv')) });

/** Writes the reviewer's columns for the rows named; every other value, and every other row, stays as it was. */
export function saveInbox(edits) {
  const rows = readCsv(file('review.csv'));
  const byKey = new Map(rows.map((r) => [`${r.kind}:${r.id}`, r]));
  for (const e of edits ?? []) {
    const row = byKey.get(`${e.kind}:${e.id}`);
    if (!row) throw new ReviewError(`${e.kind}:${e.id} is not in review.csv`, 404, 'item_missing');
    const ok = String(e.ok ?? '').trim().toLowerCase();
    if (!['', 'y', 'n'].includes(ok)) throw new ReviewError(`${e.id}: Keep (y), Drop (n) or nothing`);
    Object.assign(row, Object.fromEntries(REVIEWER_COLUMNS.filter((c) => c in e).map((c) => [c, c === 'ok' ? ok : String(e[c] ?? '').trim()])));
  }
  writeCsv(file('review.csv'), REVIEW_COLUMNS, rows);
  return rows.length;
}
