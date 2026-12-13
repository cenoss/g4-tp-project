// H2 inbox drafts (pure): unsaved Keep/Drop choices and fixes, kept across reloads, script runs and page refreshes.
// A reload never wipes edits; a save clears only what was sent, so anything typed during the request survives.

export const EDITABLE = ['ok', 'note', 'fix_actor', 'fix_signal', 'fix_relevance', 'fix_responds_to'];
export const FIX_COLUMNS = ['fix_actor', 'fix_signal', 'fix_relevance', 'fix_responds_to'];
export const rowKey = (r) => `${r.kind}:${r.id}`;
/** Keep/Drop as apply-review reads it: y/yes/Y → 'y', n/no/N → 'n', anything else → ''. */
export const answer = (v) => ({ y: 'y', yes: 'y', n: 'n', no: 'n' }[String(v ?? '').trim().toLowerCase()] ?? '');
export const savedValue = (row, col) => (col === 'ok' ? answer(row.ok) : String(row[col] ?? ''));
export const valueOf = (row, col, edits) => edits?.[rowKey(row)]?.[col] ?? savedValue(row, col);

/** Sets one edited column; an edit back to the saved value is removed. */
export function setEdit(edits, row, col, value) {
  const k = rowKey(row);
  const next = { ...(edits[k] ?? {}) };
  if (String(value) === savedValue(row, col)) delete next[col]; else next[col] = String(value);
  const out = { ...edits };
  if (Object.keys(next).length) out[k] = next; else delete out[k];
  return out;
}

/** Keeps an edit only if its row still exists and it still differs from the reloaded saved value. */
export function mergeAfterReload(edits, rows) {
  const byKey = new Map((rows ?? []).map((r) => [rowKey(r), r]));
  const out = {};
  let dropped = 0;
  for (const [k, cols] of Object.entries(edits ?? {})) {
    const row = byKey.get(k);
    if (!row) { dropped += 1; continue; }
    const keep = Object.fromEntries(Object.entries(cols).filter(([c, v]) => EDITABLE.includes(c) && String(v) !== savedValue(row, c)));
    if (Object.keys(keep).length) out[k] = keep;
  }
  return { edits: out, dropped };
}

/** After a successful save: remove only the columns whose current value equals what was sent. */
export function clearSent(edits, sent) {
  const out = {};
  for (const [k, cols] of Object.entries(edits ?? {})) {
    const left = Object.fromEntries(Object.entries(cols).filter(([c, v]) => sent?.[k]?.[c] !== v));
    if (Object.keys(left).length) out[k] = left;
  }
  return out;
}

/** What Apply would do, counted over the effective values (saved plus unsaved). */
export function applySummary(rows, edits = {}) {
  const s = { keep: 0, keepEvents: 0, keepFigures: 0, drop: 0, fixed: 0, undecided: 0 };
  for (const r of rows ?? []) {
    const ok = answer(valueOf(r, 'ok', edits));
    if (ok === 'y') {
      s.keep += 1;
      if (r.kind === 'event') s.keepEvents += 1; else s.keepFigures += 1;
      if (FIX_COLUMNS.some((c) => valueOf(r, c, edits).trim())) s.fixed += 1;
    } else if (ok === 'n') s.drop += 1;
    else s.undecided += 1;
  }
  return s;
}

export const dirtyCount = (edits) => Object.keys(edits ?? {}).length;
