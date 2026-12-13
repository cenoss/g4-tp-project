import { useMemo } from 'react';
import { Check, MessageSquareWarning, RefreshCw, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { buildHash, setQuery, useRoute } from '../lib/route.js';
import { Button, FilterChip, State, Tag } from '../components/ui.jsx';
import { taipeiDay, taipeiTime, titleForId } from './labels.jsx';

const DECISIONS = ['approve', 'request_changes', 'reject', 'revised', 'apply-review'];
const ICON = { approve: Check, reject: X, request_changes: MessageSquareWarning, revised: RefreshCw, 'apply-review': Check };
const dkey = (d) => `decision_${d.replace('-', '_')}`;
const AGENT_NAME = { 'evidence-analyst': 'agentNameEvidence', 'research-synthesist': 'agentNameSynthesist', 'business-strategist': 'agentNameStrategist' };

/** Every decision from the published log (T) — no Note column ever. Falls back to S: current sign-offs only. */
export default function HistoryView({ log, items }) {
  const i18n = useI18n();
  const { t } = i18n;
  const route = useRoute();
  const decision = DECISIONS.includes(route.query.get('decision')) ? route.query.get('decision') : null;
  const itemId = route.query.get('item');

  const rows = useMemo(() => [...(log.rows ?? [])]
    .filter((r) => (!decision || r.decision === decision) && (!itemId || r.item === itemId))
    .sort((a, b) => (a.time < b.time ? 1 : a.time > b.time ? -1 : 0)), [log.rows, decision, itemId]);
  const days = useMemo(() => {
    const out = new Map();
    for (const r of rows) { const d = taipeiDay(r.time); if (!out.has(d)) out.set(d, []); out.get(d).push(r); }
    return [...out];
  }, [rows]);

  let body;
  if (log.status === 'loading') body = <State kind="loading" />;
  else if (log.status !== 'ready') {
    const signed = items.filter((i) => i.approvals.length).flatMap((i) => i.approvals.map((who) => ({ id: i.id, who, date: i.record.approved_date })));
    body = (
      <>
        <p className="notice" role="note"><span>{t('historyUnavailable')}</span></p>
        {signed.length ? (
          <table className="data">
            <caption className="sr-only">{t('historySignedNow')}</caption>
            <thead><tr><th scope="col">{t('historyItem')}</th><th scope="col">{t('historyReviewer')}</th><th scope="col">{t('date')}</th></tr></thead>
            <tbody>{signed.map((s) => <tr key={`${s.id}-${s.who}`}><td><a href={buildHash('review', undefined, { item: s.id })}>{titleForId(s.id, items, i18n)}</a></td><td>{s.who}</td><td className="tnum">{s.date ?? '—'}</td></tr>)}</tbody>
          </table>
        ) : <State kind="empty" size="sm">{t('historyEmpty')}</State>}
      </>
    );
  } else if (!log.rows.length) body = <State kind="empty">{t('historyEmpty')}</State>;
  else if (!rows.length) body = <State kind="filtered" action={<Button size="sm" onClick={() => setQuery({ decision: null, item: null })}>{t('clearFilter')}</Button>}>{t('historyNoMatch')}</State>;
  else {
    body = (
      <table className="data rm-hist-table">
        <caption className="sr-only">{t('historyCaption', { n: rows.length })}</caption>
        <thead><tr><th scope="col">{t('historyTime')}</th><th scope="col">{t('historyReviewer')}</th><th scope="col">{t('historyDecision')}</th><th scope="col">{t('historyItem')}</th><th scope="col">{t('historyJob')}</th></tr></thead>
        {days.map(([day, list]) => (
          <tbody key={day}>
            <tr><th scope="rowgroup" colSpan={5}>{day}</th></tr>
            {list.map((r, i) => {
              const Icon = ICON[r.decision] ?? Check;
              return (
                <tr key={`${r.time}-${i}`}>
                  <td className="rm-time">{taipeiTime(r.time).slice(11)}</td>
                  <td>{AGENT_NAME[r.reviewer] ? t(AGENT_NAME[r.reviewer]) : r.reviewer}</td>
                  <td><span className="inline-flex items-center gap-1.5"><Icon size={13} aria-hidden />{t(dkey(r.decision))}</span></td>
                  <td><a href={buildHash('review', undefined, { item: r.item })}>{titleForId(r.item, items, i18n, { short: true })}</a> <span className="rm-id text-muted">{r.item}</span></td>
                  <td>{r.job ? <span className="rm-id">{r.job}</span> : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    );
  }

  return (
    <div className="rm-full-pane">
      <div className="rm-section-pad">
        <div className="flex flex-col gap-1">
          <h1 className="text-h2 font-semibold"><span className="sr-only">{t('roomTitle')}: </span>{t('roomHistory')}</h1>
          <p className="text-meta text-ink-2">{t('historyLead')}</p>
        </div>
        {log.status === 'ready' && log.rows.length > 0 && (
          <div className="rm-chips" role="group" aria-label={t('historyFilter')}>
            <FilterChip pressed={!decision} onClick={() => setQuery({ decision: null })}>{t('all')}</FilterChip>
            {DECISIONS.map((d) => <FilterChip key={d} pressed={decision === d} count={log.rows.filter((r) => r.decision === d).length} onClick={() => setQuery({ decision: d })}>{t(dkey(d))}</FilterChip>)}
            {itemId && <Tag variant="id">{itemId} <button type="button" className="ms-1 underline" onClick={() => setQuery({ item: null })}>{t('clearFilter')}</button></Tag>}
          </div>
        )}
        {body}
      </div>
    </div>
  );
}
