import { useMemo, useState } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { headlineIsStale } from '../lib/reviewRules.js';
import { useWatch } from '../lib/watchContext.jsx';
import { usePanels } from '../panels/context.js';
import { suggestedResponse } from '../lib/model.js';
import { addDays, byDateThenId, headlineMove, readCoverage, ribbonWeeks, shortWeek, uncoveredSpans } from '../lib/viz.js';
import { useWidth } from './common.js';
import { CoverageNote, HatchDefs, HatchKey, MarkRing, Readout, ReadoutBody, SignalKey, SignalMark, useHatchId, useHot, useMarkHandlers, useRoving, useSelectedId } from './kit.jsx';
import { PlatformName } from '../components/PlatformLogo.jsx';
import { SignalLabel } from '../components/ui.jsx';
import { Card, Header, Segmented, State } from '../components/ui.jsx';

const PITCH = 12;

/**
 * Unit chart: one glyph per verified move, stacked in its column (a week on Harbor, a day on Port). A count is a number of
 * glyphs, so no axis or aggregate is needed. Signal is shape plus hue; High relevance carries an ink outline; nothing is sized.
 * One tab stop: arrows move between columns and up the stack; Enter opens a move or picks the column.
 */
export function StackStrip({ columns, annotation = null, ringIds = null, tickIds = null, coverage = true, selectedColumn = null, onColumn, columnHint, label, className = '' }) {
  const { t, pick, actor, detail } = useI18n();
  const { tokens: tk, data } = useDash();
  const { watch } = useWatch();
  const { open } = usePanels();
  const [measure, width] = useWidth();
  const hatch = useHatchId();
  const hotApi = useHot();
  const selected = useSelectedId('move');

  const n = columns.length;
  const pw = width - 8;
  const col = pw / Math.max(1, n);
  const maxStack = Math.max(1, ...columns.map((c) => c.moves.length));
  const top = annotation ? 36 : 8;
  const base = top + maxStack * PITCH + 2;
  const stripY = base + 5, labelY = stripY + 22;
  const h = labelY + 20;
  const cx = (i) => 4 + col * i + col / 2;
  const gy = (k) => base - PITCH * (k + 0.5);
  const all = useMemo(() => columns.flatMap((c) => c.moves).sort(byDateThenId), [columns]);
  const list = useMemo(() => all.map((e) => e.event_id), [all]);

  // Item ids: `c:{column}` for the label, `m:{event}` for a glyph. Level 0 is the label; level k is the k-th glyph from the bottom.
  const items = columns.flatMap((c) => [`c:${c.id}`, ...c.moves.map((e) => `m:${e.event_id}`)]);
  const where = (id) => {
    for (let i = 0; i < n; i++) {
      if (id === `c:${columns[i].id}`) return { i, level: 0 };
      const k = columns[i].moves.findIndex((e) => `m:${e.event_id}` === id);
      if (k >= 0) return { i, level: k + 1 };
    }
    return null;
  };
  const at = (i, level) => {
    const c = columns[i];
    if (!c) return null;
    const l = Math.min(level, c.moves.length);
    return l === 0 ? `c:${c.id}` : `m:${c.moves[l - 1].event_id}`;
  };
  const activate = (id, ev) => {
    if (id.startsWith('c:')) { onColumn?.(id.slice(2)); return; }
    if ((ev?.metaKey || ev?.ctrlKey) && ev.type === 'click') return;
    open('move', id.slice(2), { list });
  };
  const rov = useRoving({
    ids: items,
    onActivate: activate,
    onEscape: () => hotApi.clear(),
    neighbor: (id, key) => {
      const w = where(id);
      if (!w) return undefined;
      if (key === 'ArrowRight') return at(Math.min(n - 1, w.i + 1), w.level) === id ? null : at(Math.min(n - 1, w.i + 1), w.level);
      if (key === 'ArrowLeft') return at(Math.max(0, w.i - 1), w.level) === id ? null : at(Math.max(0, w.i - 1), w.level);
      if (key === 'ArrowUp') return w.level < columns[w.i].moves.length ? at(w.i, w.level + 1) : null;
      if (key === 'ArrowDown') return w.level > 0 ? at(w.i, w.level - 1) : null;
      if (key === 'Home') return at(0, w.level);
      if (key === 'End') return at(n - 1, w.level);
      return undefined;
    },
  });
  const handlers = useMarkHandlers(hotApi, activate);

  const hotId = hotApi.hot?.id ?? null;
  const hotMove = hotId?.startsWith('m:') ? all.find((e) => e.event_id === hotId.slice(2)) : null;
  const hotCol = hotId?.startsWith('c:') ? columns.find((c) => `c:${c.id}` === hotId) : null;
  const hotPos = hotMove ? { i: columns.findIndex((c) => c.moves.includes(hotMove)), k: columns.find((c) => c.moves.includes(hotMove)).moves.indexOf(hotMove) } : null;
  const hotAt = hotPos ? { x: cx(hotPos.i), y: gy(hotPos.k) } : hotCol ? { x: cx(columns.indexOf(hotCol)), y: labelY - 6 } : null;

  const moveStatus = (e) => {
    const chosen = watch.chosen.get(e.event_id);
    if (chosen) return [`${t('chosenInBrief', { week: chosen.week })}: ${t(`resp_${chosen.response}`)}`];
    if (e.actor !== 'ETtoday' && watch.kindOf(e) === 'suggested') return [`${t('suggestedNotAssessed')}: ${t(`resp_${suggestedResponse(e, data.verdicts)}`)}`];
    return [];
  };
  const nameOfMove = (e) => `${e.event_date}, ${actor(e.actor)}: ${pick(e, 'summary')}. ${t(`s_${e.signal}`)}, ${t(`rel_${e.relevance}`)}. ${moveStatus(e).join(' ')}`;

  // Headline annotation: leader from the label row down to the ringed glyph.
  let note = null;
  if (annotation) {
    const ci = columns.findIndex((c) => c.moves.some((e) => e.event_id === annotation.event.event_id));
    if (ci >= 0) {
      const k = columns[ci].moves.findIndex((e) => e.event_id === annotation.event.event_id);
      const room = ci > n / 2 ? cx(ci) - 8 : width - cx(ci) - 16;
      const max = Math.max(16, Math.floor(room / 6.3));
      const full = annotation.text;
      const text = full.length > max ? `${full.slice(0, max - 1).trim()}…` : full;
      note = { x: cx(ci), y: gy(k), text, anchor: ci > n / 2 ? 'end' : 'start' };
    }
  }

  return (
    <div ref={measure} className={`relative w-full ${className}`}>
      <svg width={width} height={h} role="presentation" ref={rov.ref} onKeyDown={rov.onKeyDown} onFocus={rov.onFocus} onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) hotApi.hide(0); }}>
        <HatchDefs id={hatch} tk={tk} />
        <line x1={4} x2={width - 4} y1={base} y2={base} stroke={tk.axis} aria-hidden />
        {columns.map((c, i) => {
          const sel = selectedColumn === c.id;
          const cid = `c:${c.id}`;
          const ring = hotApi.hot?.id === cid && hotApi.hot.by !== 'pointer';
          return (
            <g key={c.id}>
              {sel && <rect x={4 + col * i + 1} y={top - 4} width={col - 2} height={h - top - 2} rx={4} fill="none" stroke={tk.ink} strokeWidth={1.5} aria-hidden />}
              {coverage && c.partial && <rect x={4 + col * i + 2} y={stripY} width={col - 4} height={6} fill={`url(#${hatch})`} stroke={tk.axis} strokeWidth={0.75} aria-hidden />}
              <g
                role="button" aria-label={c.aria} {...rov.markProps(cid)} {...handlers(cid)}
              >
                <rect x={4 + col * i} y={stripY + 8} width={col} height={labelY - stripY + 4} fill="transparent" />
                <text x={cx(i)} y={labelY} fontSize={11} textAnchor="middle" fill={sel ? tk.ink : tk.muted} fontWeight={sel ? 700 : 400}>{c.label}</text>
                {c.sub && <text x={cx(i)} y={labelY + 11} fontSize={9.5} textAnchor="middle" fill={tk.muted} aria-hidden>{c.sub}</text>}
                {c.brief && <line x1={cx(i) - 9} x2={cx(i) + 9} y1={labelY + (c.sub ? 15 : 4)} y2={labelY + (c.sub ? 15 : 4)} stroke={tk.ink} strokeWidth={2} aria-hidden />}
                {ring && <rect x={4 + col * i + 1} y={stripY + 8} width={col - 2} height={labelY - stripY + 4} rx={4} fill="none" stroke={tk.ink} strokeWidth={2} />}
              </g>
              {c.moves.map((e, k) => {
                const id = `m:${e.event_id}`;
                const sx = cx(i), sy = gy(k);
                const ringOn = (hotApi.hot?.id === id && hotApi.hot.by !== 'pointer') || selected === e.event_id;
                return (
                  <g key={id} role="button" aria-label={nameOfMove(e)} {...rov.markProps(id)} {...handlers(id)}>
                    <rect x={sx - Math.max(6, Math.min(col / 2, 12))} y={sy - PITCH / 2} width={Math.max(12, Math.min(col, 24))} height={PITCH} fill="transparent" />
                    <SignalMark signal={e.signal} x={sx} y={sy} size={10} high={e.relevance === 'high'} tk={tk} />
                    {ringIds?.has(e.event_id) && <MarkRing x={sx} y={sy} r={8.5} tk={tk} />}
                    {tickIds?.has(e.event_id) && <path d={`M${sx - 3},${sy + 7} L${sx + 3},${sy + 7} L${sx},${sy + 10.5} Z`} fill={tk.ink} aria-hidden />}
                    {ringOn && <MarkRing x={sx} y={sy} r={9.5} tk={tk} />}
                  </g>
                );
              })}
            </g>
          );
        })}
        {note && (
          <g aria-hidden>
            <circle cx={note.x} cy={note.y} r={8.5} fill="none" stroke={tk.ink} strokeWidth={1.75} />
            <line x1={note.x} x2={note.x} y1={note.y - 9} y2={14} stroke={tk['ink-2']} />
            <circle cx={note.x} cy={14} r={2} fill={tk['ink-2']} />
            <text x={note.anchor === 'start' ? note.x + 7 : note.x - 7} y={17} fontSize={12} fontWeight={600} textAnchor={note.anchor} fill={tk.ink} paintOrder="stroke" stroke={tk.surface} strokeWidth={3.5}>{note.text}</text>
          </g>
        )}
      </svg>
      {(hotMove || hotCol) && (
        <Readout at={hotAt} width={width} hotApi={hotApi}>
          {hotMove ? (
            <ReadoutBody
              title={<PlatformName name={hotMove.actor} label={actor(hotMove.actor)} />} sub={hotMove.event_date}
              values={[pick(hotMove, 'summary'), <span key="s" className="inline-flex flex-wrap items-center gap-x-2"><SignalLabel value={hotMove.signal} /><span className="text-muted">{t(`rel_${hotMove.relevance}`)}</span></span>]}
              status={[...moveStatus(hotMove), annotation?.event.event_id === hotMove.event_id ? t('headlineMove') : null]}
              source={`${hotMove.source_name ?? ''}${hotMove.source_tier ? ` · ${t('tierN', { n: hotMove.source_tier })}` : ''}${detail ? ` · ${hotMove.event_id}` : ''}`}
            />
          ) : (
            <ReadoutBody title={hotCol.title} values={[t('nMoves', { n: hotCol.moves.length })]} status={[hotCol.briefLine, hotCol.partial ? t('someNotCollected') : null]} hint={onColumn ? columnHint : false} />
          )}
        </Readout>
      )}
    </div>
  );
}

/** H1: the 13 weeks to the run date, one glyph per move, the headline's move ringed and annotated. */
export function WeekRibbon({ weekFilter, onWeek }) {
  const { t, lang, pick, actor } = useI18n();
  const { data, manifest, errors } = useDash();
  const { watch, latestBrief } = useWatch();
  const [all13, setAll13] = useState(false);
  const cov = useMemo(() => readCoverage(manifest), [manifest]);
  const narrow = typeof window !== 'undefined' && window.innerWidth < 640;
  const n = narrow && !all13 ? 8 : 13;

  const weeks = useMemo(() => ribbonWeeks(watch.moves, watch.end, data.watch_briefs, n), [watch.moves, watch.end, data.watch_briefs, n]);
  const published = (manifest?.headline_status ?? 'approved') === 'approved' && (manifest?.sample || !headlineIsStale(latestBrief?.week));
  const headline = useMemo(() => (published ? headlineMove(manifest, latestBrief, watch.eventById, lang) : null), [published, manifest, latestBrief, watch.eventById, lang]);
  const total = weeks.reduce((s, w) => s + w.moves.length, 0);

  const columns = weeks.map((w) => {
    const start = w.start, end = w.end > watch.end ? watch.end : w.end;
    const partial = !!cov && [...cov.byActor.keys()].some((a) => uncoveredSpans(cov, a, start, end).length > 0);
    const briefLine = w.brief ? t('briefWeekAnn', { week: shortWeek(w.id), status: t(w.brief.status === 'approved' ? 'approved' : 'draft') }) : null;
    return {
      id: w.id, label: shortWeek(w.id), sub: w.start.slice(5), moves: w.moves, brief: !!w.brief, partial,
      title: `${w.id} · ${w.start.slice(5)} – ${w.end.slice(5)}`, briefLine,
      aria: `${w.id}, ${w.start} – ${w.end}: ${t('nMoves', { n: w.moves.length })}.${w.brief ? ` ${briefLine}.` : ''}${partial ? ` ${t('someNotCollected')}.` : ''}`,
    };
  });
  const headText = headline ? pick(headline, 'summary') : '';
  const annotation = headline && published ? { event: headline, text: headText.startsWith(actor(headline.actor)) ? headText : `${actor(headline.actor)} · ${headText}` } : null;

  const summary = t('sumH1', { n: total, k: weeks.length, from: weeks[0]?.start, to: watch.end })
    + (annotation ? ` ${t('sumH1Headline', { who: actor(headline.actor), date: headline.event_date })}` : '');

  if (errors.events) return null;
  return (
    <Card as="section" id="ribbon" aria-labelledby="ribbon-title" className="min-w-0">
      <Header
        level={2} id="ribbon-title" title={t('weekRibbon')} sub={t('weekRibbonSub')} desc={t('weekRibbonDesc')}
        meta={narrow ? <Segmented size="sm" label={t('ribbonWeeks')} value={all13 ? '13' : '8'} onChange={(v) => setAll13(v === '13')} options={[{ value: '8', label: t('nWeeks', { n: 8 }) }, { value: '13', label: t('nWeeks', { n: 13 }) }]} /> : null}
      />
      {!watch.moves.length ? <State kind="empty">{t('noData')}</State> : weeks.length < 2 ? null : (
        <div role="group" aria-roledescription={t('roleStack')} aria-label={t('weekRibbon')} aria-describedby="ribbon-summary ribbon-keys">
          <p id="ribbon-summary" className="sr-only">{summary}</p>
          <span id="ribbon-keys" className="sr-only">{t('chartKeysHint')}</span>
          {!published && <p className="text-label text-muted italic mb-1">{t('headlinePending')}</p>}
          <StackStrip
            columns={columns} annotation={annotation} ringIds={annotation ? new Set([annotation.event.event_id]) : null}
            selectedColumn={weekFilter} onColumn={(id) => onWeek(weekFilter === id ? null : id)} columnHint={t('weekFilterHint')} label={t('weekRibbon')}
          />
          <div className="legend mt-2 mb-0">
            {['cooperation', 'both', 'competition', 'neutral'].map((s) => <SignalKey key={s} signal={s}>{t(`s_${s}`)}</SignalKey>)}
            <span className="legend-item"><span className="key-ring-ink" aria-hidden />{t('keyHigh')}</span>
            <span className="legend-item"><span className="key-brief" aria-hidden />{t('keyBrief')}</span>
            {cov && <HatchKey>{t('keySomeNotCollected')}</HatchKey>}
          </div>
          <div className="flex flex-col gap-0.5 mt-2"><CoverageNote cov={cov} /></div>
        </div>
      )}
    </Card>
  );
}

/** The ribbon zoomed to one brief: seven day columns, the moves the brief assessed ringed, fired triggers ticked. */
export function WeekStrip({ brief }) {
  const { t, lang } = useI18n();
  const { manifest, data } = useDash();
  const cov = useMemo(() => readCoverage(manifest), [manifest]);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(brief.period_start, i)), [brief.period_start]);
  const inWeek = useMemo(() => (data.events ?? []).filter((e) => e.checked_by && e.event_date >= brief.period_start && e.event_date <= brief.period_end), [data.events, brief]);
  const assessed = new Set((brief.moves ?? []).map((m) => m.event_id));
  const fired = (brief.triggers_fired ?? []).flatMap((f) => String(f.detail ?? '').match(/EV-\d{8}-\d{3}/g) ?? []);
  const firedSet = new Set(fired);
  const dayName = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang === 'zh' ? 'zh-TW' : 'en-GB', { weekday: 'short', timeZone: 'UTC' });
  const columns = days.map((d) => ({
    id: d, label: dayName(d), sub: d.slice(5), moves: inWeek.filter((e) => e.event_date === d).sort((a, b) => a.event_id.localeCompare(b.event_id)),
    partial: !!cov && [...cov.byActor.keys()].some((a) => uncoveredSpans(cov, a, d, d).length > 0), title: d, brief: false,
    aria: `${d}: ${t('nMoves', { n: inWeek.filter((e) => e.event_date === d).length })}`,
  }));
  if (!inWeek.length) return null;
  return (
    <Card as="section" aria-labelledby="strip-title" className="min-w-0">
      <Header level={2} id="strip-title" title={t('weekStrip')} sub={brief.week} desc={t('weekStripDesc')} />
      <div role="group" aria-roledescription={t('roleStack')} aria-label={t('weekStrip')} aria-describedby="strip-summary strip-keys">
        <p id="strip-summary" className="sr-only">{t('sumStrip', { week: brief.week, n: inWeek.length, a: assessed.size, f: firedSet.size })}</p>
        <span id="strip-keys" className="sr-only">{t('chartKeysHint')}</span>
        <StackStrip columns={columns} ringIds={assessed} tickIds={firedSet} coverage={!!cov} label={t('weekStrip')} />
        <div className="legend mt-2 mb-0">
          {['cooperation', 'both', 'competition', 'neutral'].map((s) => <SignalKey key={s} signal={s}>{t(`s_${s}`)}</SignalKey>)}
          <span className="legend-item"><span className="key-ring-ink" aria-hidden />{t('keyAssessed')}</span>
          <span className="legend-item"><span className="key-tick" aria-hidden />{t('keyTrigger')}</span>
          {cov && <HatchKey>{t('keySomeNotCollected')}</HatchKey>}
        </div>
      </div>
    </Card>
  );
}
