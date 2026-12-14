import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, LoaderCircle, RotateCcw, Search, UserCheck, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { setQuery, useRoute } from '../lib/route.js';
import { ACTION_GROUPS, GROUP_ORDER, forReviewer, isActionable, matchesText, nextActionable, pendingRevision } from '../lib/queue.js';
import { LOCK_KEY } from '../lib/reviewConn.js';
import { isTyping } from '../components/Shortcuts.jsx';
import { Button, FilterChip, State, Tag, ToggleButton } from '../components/ui.jsx';
import { useLive, useReview } from './context.js';
import { useAnalyst } from './gateStore.js';
import ItemInspector, { EmptyInspector } from './ItemInspector.jsx';
import { ItemTitle, KindTag, Pips, itemTitle, shortTitle, signedText } from './labels.jsx';
import { GATE_KINDS, stageOfKind } from '../lib/roomNav.js';
import PageHead from './PageHead.jsx';
import { buildHash } from '../lib/route.js';

const CHIPS = ['needs', 'revised', 'second', 'first', 'changes', 'rejected', 'done'];
const optId = (id) => `rm-opt-${id}`;
const narrow = () => window.matchMedia?.('(max-width: 767.98px)').matches;

function RowState({ item, me }) {
  const { t } = useI18n();
  const r = useReview();
  const rec = item.record;
  const job = pendingRevision(item.id, r.jobs);
  if (item.group === 'revised') return <Tag variant="new" sm>{t('rowRevised')}</Tag>;
  if (job) return job.status === 'running'
    ? <span className="rm-state" data-state="running"><LoaderCircle size={11} className="rm-spin" aria-hidden />{t('rowAgentRunning')}</span>
    : <span className="rm-state" data-state="running">{t('rowQueuedFor', { agent: r.agentName?.(job.agent) ?? job.agent })}</span>;
  if (item.bucket === 'changes') return <span className="rm-state" data-state="changes"><RotateCcw size={11} aria-hidden />{t('rowChanges', { who: rec.change_request?.by ?? '—' })}</span>;
  if (item.bucket === 'rejected') return <span className="rm-state" data-state="rejected"><X size={11} aria-hidden />{t('rowRejected', { who: rec.rejected_by ?? '—' })}</span>;
  if (item.bucket === 'done') return <span className="rm-state" data-state="approved"><Check size={11} aria-hidden />{t('statusFull')}</span>;
  if (item.inconsistent) return <Tag variant="warn" sm>{t('statusInconsistent')}</Tag>;
  if (item.bucket === 'second') {
    return <>{me && item.approvals.includes(me) ? <Tag variant="good" sm>{t('rowYouSigned')}</Tag> : <span>{t('rowSigned', { who: item.approvals[0] })}</span>}{item.status === 'approved' && <span>· {t('rowSecondPending')}</span>}</>;
  }
  return <span>{t('statusDraft')}</span>;
}

/** The queue: one listbox (one tab stop, aria-activedescendant), master–detail with the inspector and its dock.
 *  With `gate` (h3 or h4) it is that review gate: `ordered` and `counts` hold only its items. `h3Open` (H4 only) is
 *  the number of H3 items still open: cards and briefs rest on ratings, so H4 says so. */
export default function QueueView({ ordered, counts, data, log, loading, errors, gate = null, h3Open = 0 }) {
  const i18n = useI18n();
  const { t } = i18n;
  const r = useReview();
  const { announce } = useLive();
  const route = useRoute();
  const listRef = useRef(null);
  const filterRef = useRef(null);
  const apiRef = useRef(null);
  const pending = useRef(null);
  const [decided, setDecided] = useState(0);
  const [q, setQ] = useState('');

  const selected = route.query.get('item');
  const chip = CHIPS.includes(route.query.get('bucket')) ? route.query.get('bucket') : 'needs';
  const me = useAnalyst(); // the analyst named at the gate; "My work" works in the read-only room too
  const mine = !!me && route.query.get('who') === 'mine';
  const kinds = gate ? GATE_KINDS[gate] : null;
  const kind = route.query.get('kind');

  const visible = useMemo(() => ordered.filter((i) => (chip === 'needs' ? ACTION_GROUPS.includes(i.group) : i.group === chip)
    && (!kind || i.kind === kind) && (!mine || isActionable(i, me)) && matchesText(i, q)), [ordered, chip, kind, mine, me, q]);
  const groups = useMemo(() => GROUP_ORDER.map((g) => [g, visible.filter((i) => i.group === g)]).filter(([, l]) => l.length), [visible]);
  const mineStats = useMemo(() => (me ? forReviewer(ordered, me) : null), [ordered, me]);
  const item = selected ? ordered.find((i) => i.id === selected) : null;
  const active = item && visible.some((i) => i.id === item.id) ? item.id : null;

  const select = useCallback((id) => setQuery({ item: id }), []);
  useEffect(() => { if (active) document.getElementById(optId(active))?.scrollIntoView({ block: 'nearest' }); }, [active]);

  // After a decision: the listbox keeps (or regains) focus and the next actionable item becomes active (R7, AC4).
  useEffect(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    const title = (x) => shortTitle(x, i18n);
    const decidedItem = ordered.find((i) => i.id === p.id);
    const name = decidedItem ? title(decidedItem) : p.id;
    if (p.action === 'request_changes') {
      // The item stays selected (Changes requested) so its job card, with Run now, is right there (02 §6.4).
      announce(`${t('decidedChanges', { item: name })} ${t('jobQueuedFor', { agent: r.agentName?.(decidedItem?.owner) ?? '' })}`);
      requestAnimationFrame(() => (document.querySelector('#rm-sec-rev .rm-job-status') ?? listRef.current)?.focus());
      return;
    }
    const next = nextActionable(visible, p.id, me, p.order);
    const named = p.action === 'approve' && decidedItem ? `${name} (${decidedItem.approvals.length}/2)` : name;
    const verb = t(p.action === 'approve' ? 'decidedApproved' : 'decidedRejected', { item: named });
    announce(`${verb} ${next ? t('decidedNext', { item: title(next) }) : t('queueAllDone')}`);
    setQuery({ item: next?.id ?? null });
    listRef.current?.focus();
  }, [decided]); // eslint-disable-line react-hooks/exhaustive-deps

  const onDecided = useCallback(({ id, action, order }) => { pending.current = { id, action, order }; setDecided((n) => n + 1); }, []);
  const getOrder = useCallback(() => visible.map((i) => i.id), [visible]);

  const move = (delta, to) => {
    if (!visible.length) return;
    const idx = visible.findIndex((i) => i.id === active);
    const nextIdx = to === 'first' ? 0 : to === 'last' ? visible.length - 1 : idx < 0 ? 0 : Math.min(visible.length - 1, Math.max(0, idx + delta));
    select(visible[nextIdx].id);
  };
  const tryAct = (action) => {
    const api = apiRef.current;
    const reason = api ? api.act(action) : { key: LOCK_KEY[r.lockReason] ?? 'lockPublished' };
    if (reason) announce(t(reason.key, reason.vars));
  };
  const onKey = (e) => {
    if (e.isComposing || e.keyCode === 229 || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowDown' || k === 'j') { e.preventDefault(); move(1); }
    else if (k === 'ArrowUp' || k === 'k') { e.preventDefault(); move(-1); }
    else if (k === 'Home') { e.preventDefault(); move(0, 'first'); }
    else if (k === 'End') { e.preventDefault(); move(0, 'last'); }
    else if (k === 'Enter' && active) { e.preventDefault(); if (!apiRef.current?.focusFirst()) announce(t(LOCK_KEY[r.lockReason] ?? 'lockPublished')); }
    else if (active && (k === 'a' || k === 'c' || k === 'r') && !e.shiftKey) { e.preventDefault(); tryAct({ a: 'approve', c: 'request_changes', r: 'reject' }[k]); }
    else if (k === 'm' && me) { e.preventDefault(); setQuery({ who: mine ? null : 'mine' }); }
  };
  const onFocus = () => { if (!selected && visible.length) select(visible[0].id); };
  const choose = (id) => {
    select(id);
    if (narrow()) requestAnimationFrame(() => { const h = document.getElementById('rm-insp-title'); h?.scrollIntoView({ block: 'start' }); h?.focus({ preventScroll: true }); });
  };
  const onFilterKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); setQ(''); listRef.current?.focus(); } };
  // Esc inside the inspector (not in a form or dialog) returns focus to the selected row.
  const onInspKey = (e) => { if (e.key === 'Escape' && !e.defaultPrevented && !isTyping(e.target)) { e.preventDefault(); listRef.current?.focus(); } };

  const chipCount = (c) => (c === 'needs' ? counts.needsAction : counts[c]);
  const groupLabel = (g) => t(`bucket_${g}`);
  const noReviewFiles = counts.total === 0 && counts.incomplete.length > 0;

  let listBody;
  if (loading) {
    listBody = <div role="status">{Array.from({ length: 6 }, (_, i) => <div key={i} className="rm-skel-row"><div className="skel h-3.5 w-3/5" /><div className="skel h-3 w-1/3" /></div>)}<span className="sr-only">{t('queueLoading')}</span></div>;
  } else if (noReviewFiles) {
    listBody = <div className="p-3"><State kind="error" action={<Button size="sm" onClick={() => window.location.reload()}>{t('retry')}</Button>}>{t('queueError', { file: counts.incomplete.join(', ') })}</State></div>;
  } else if (!visible.length) {
    listBody = (
      <div className="p-3">
        {q ? <State kind="filtered" action={<Button size="sm" onClick={() => setQ('')}>{t('clearFilter')}</Button>}>{t('queueNoMatch', { q })}</State>
          : chip === 'needs' && !mine ? <State kind="quiet" action={counts.done > 0 && <Button variant="link" size="sm" onClick={() => setQuery({ bucket: 'done' })}>{t('queueShowApproved')}</Button>}>{t('queueNothingWaiting', { n: counts.total })}</State>
            : <State kind="empty" size="sm">{t('queueEmptyGroup', { group: chip === 'needs' ? t('needsAction') : groupLabel(chip) })} <Button variant="link" size="sm" onClick={() => setQuery({ bucket: null, who: null })}>{t('queueBackNeeds')}</Button></State>}
      </div>
    );
  }

  return (
    <div className="rm-page">
      <PageHead
        eyebrow={gate ? t('roomEyebrowGate', { code: gate.toUpperCase() }) : t('roomEyebrowRecord')}
        title={gate ? t(gate === 'h3' ? 'roomH3' : 'roomH4').split(' · ').slice(1).join(' · ') : t('roomAllSignoffs')}
        lead={gate ? t(`gateLead_${gate}`) : null}
      >
        {gate === 'h4' && h3Open > 0 && <p className="rm-warn-ink text-label inline-flex gap-1.5 items-start" role="note"><AlertTriangle size={14} aria-hidden /><span>{t('h4AfterH3', { n: h3Open })} <a href={buildHash('review', 'h3')}>{t('roomH3')}</a></span></p>}
      </PageHead>
    <div className="rm-panes flex-1 min-h-0">
      <section className="rm-pane" aria-labelledby="rm-page-h1">
        <div className="rm-pane-head">
          <p className="rm-sum-inline text-label text-ink-2"><strong className="tnum">{counts.needsAction}</strong> {t('railToSign')}</p>
          <div className="rm-filter">
            <Search size={14} aria-hidden />
            <input id="rm-filter" ref={filterRef} className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onFilterKey} placeholder={t('queueFilterPh')} aria-label={t('queueFilter')} />
          </div>
          <div className="rm-chips" role="group" aria-label={t('queueChips')}>
            {CHIPS.filter((c) => c !== 'revised' || counts.revised > 0).map((c) => (
              <FilterChip key={c} pressed={chip === c} count={<span className={chipCount(c) === 0 ? 'rm-zero' : undefined}>{chipCount(c)}</span>}
                onClick={() => setQuery({ bucket: c === 'needs' ? null : c })}>
                {c === 'needs' ? t('needsAction') : t(`bucket_${c}`)}
              </FilterChip>
            ))}
          </div>
          {kinds && (
            <div className="rm-chips" role="group" aria-label={t('queueKinds')}>
              {kinds.map((k) => <FilterChip key={k} pressed={kind === k} count={ordered.filter((i) => i.kind === k).length} onClick={() => setQuery({ kind: kind === k ? null : k })}>{t(`kindLong_${k}`)}</FilterChip>)}
            </div>
          )}
          {me && (
            <div><ToggleButton pressed={mine} onClick={() => setQuery({ who: mine ? null : 'mine' })} aria-keyshortcuts="m">
              <UserCheck size={14} aria-hidden />{t('myWork')}<span className="tnum text-muted">{mineStats?.canSign.length ?? 0}</span>
            </ToggleButton></div>
          )}
          {counts.incomplete.length > 0 && !noReviewFiles && <p className="rm-err text-label" role="note"><AlertTriangle size={14} aria-hidden />{t('countsIncomplete', { file: counts.incomplete.join(', ') })}</p>}
        </div>
        <div className="rm-pane-body">
          {listBody ?? (
            <div
              ref={listRef} role="listbox" tabIndex={0} className="rm-listbox" aria-label={t('queueListLabel', { n: visible.length })}
              aria-activedescendant={active ? optId(active) : undefined} onKeyDown={onKey} onFocus={onFocus}
            >
              {groups.map(([g, list]) => (
                <div key={g} role="group" aria-labelledby={`rm-g-${g}`}>
                  <div id={`rm-g-${g}`} className="rm-ghead"><span>{groupLabel(g)}</span><span className="rm-n">{list.length}</span></div>
                  {list.map((i) => (
                    <div
                      key={i.id} id={optId(i.id)} role="option" aria-selected={i.id === active}
                      className={`rm-qrow${i.id === active ? ' rm-active' : ''}${i.bucket === 'rejected' ? ' rm-rejected' : ''}`} data-stage={stageOfKind(i.kind)}
                      aria-label={`${t(`kind_${i.kind}`)} ${itemTitle(i, i18n)}, ${signedText(i, t)}, ${groupLabel(i.group)}`}
                      onClick={() => choose(i.id)}
                    >
                      <span className="rm-l1">
                        <KindTag kind={i.kind} label={t(`kind_${i.kind}`)} />
                        <span className="rm-t"><ItemTitle item={i} i18n={i18n} /></span>
                        {i.kind === 'outlet' && i.record.outlet === 'ETtoday' && <Tag sm>{t('ownOutlet')}</Tag>}
                      </span>
                      <Pips approvals={i.approvals} />
                      <span className="rm-l2"><span className="rm-id">{i.id}</span><RowState item={i} me={me} /></span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
          {mine && mineStats?.waiting.length > 0 && <p className="rm-foot">{t('waitingOnOthers', { n: mineStats.waiting.length })}</p>}
        </div>
      </section>
      <section className="rm-pane" aria-label={t('inspLabel')} onKeyDown={onInspKey}>
        {loading ? <div className="rm-section-pad"><State kind="loading" /></div>
          : item ? <ItemInspector item={item} data={data} log={log} apiRef={apiRef} onDecided={onDecided} getOrder={getOrder} errors={errors} />
            : <EmptyInspector kind={selected ? 'missing' : 'select'} id={selected} onBack={selected ? () => setQuery({ item: null }) : null} />}
      </section>
    </div>
    </div>
  );
}
