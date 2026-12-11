// Pure rules behind "since your last visit" (no browser APIs, so they can be tested).
import { ratingChanges } from './model.js';

/** Rolls the visit day forward once per calendar day. Pure, so it can be tested. */
export function rollVisit(state, day) {
  // Marks written by the old build carried only `lastVisit`, restamped on every load: it is the best "last day" there is.
  const last = state.lastDay ?? state.lastVisit ?? null;
  if (!last) return { ...state, lastDay: day, previousDay: null };
  if (last === day) return { ...state, lastDay: day };
  return {
    ...state, previousDay: last, lastDay: day,
    seenRecIds: [...new Set([...(state.seenRecIds ?? []), ...(state.seenRecToday ?? [])])], seenRecToday: [],
  };
}

/** A move is new when it was checked (or, failing that, happened) after the reader's previous visit day. */
export const isNewMove = (previousDay, e) => !!previousDay && (e.checked_date ?? e.event_date) > previousDay;


const nextDay = (iso) => new Date(Date.parse(iso) + 864e5).toISOString().slice(0, 10);

/**
 * What is new since `previousDay`, counted from the loaded records. An item whose count cannot be computed is left out
 * (undefined), never shown as 0. Moves and briefs count by data date; rating changes by comparing the ratings in effect
 * on `previousDay` with the latest; action cards by ids this browser had not seen before.
 */
export function sinceCounts({ previousDay, moves, verdicts, outlets, briefs, recs, seenRecIds }) {
  if (!previousDay) return {};
  const out = {};
  if (moves) out.moves = moves.filter((e) => isNewMove(previousDay, e)).length;
  if (verdicts && outlets) out.ratings = ratingChanges(verdicts, outlets, { from: nextDay(previousDay), to: '9999-12-31' });
  if (recs) out.cards = recs.filter((r) => !seenRecIds.includes(r.rec_id)).length;
  if (briefs) out.briefs = briefs.filter((b) => b.run_date > previousDay);
  return out;
}
