import { useMemo } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { usePanels } from '../panels/context.js';
import { useDash } from '../lib/dash.js';
import { useWatch } from '../lib/watchContext.jsx';
import { ACTORS, suggestedResponse } from '../lib/model.js';
import {
  addDays, arcHeights, byDateThenId, chainOf, isoWeekOf, monthLabel, placeLabels, timeAxis, uncoveredSpans, weekEnd, weekStart,
} from '../lib/viz.js';
import { useWidth } from './common.js';
import { HatchDefs, MarkRing, Readout, ReadoutBody, SignalMark, useHatchId, useHot, useMarkHandlers, useRoving, useSelectedId } from './kit.jsx';
import { PlatformLogo, PlatformName, hasLogo } from '../components/PlatformLogo.jsx';
import { SignalLabel } from '../components/ui.jsx';

const SIZE = { high: 11, moderate: 8, low: 8 };
const abbr = (a) => a.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase();

/**
 * Swim-lane timeline of verified moves, one lane per actor. Signal is hue plus shape; relevance is two sizes plus an outline
 * on High. A response to a move on another lane is an S-curve; on the same lane it is an arc above the lane, labelled with
 * its lag. Periods an actor's sources did not cover are hatched, never left blank. One tab stop; arrows move between moves.
 *
 * `related` is a Set of move ids to emphasise (a week, or the evidence behind a rating): others dim, they are not removed.
 */
export function TimelineLanes({ events, start, end, cov, related = null, relatedLabel = null, weekHi = null, annotate = true, headlineId = null, triggerIds = null, briefs = [], laneHeight = 34 }) {
  const { t, lang, pick, actor, detail } = useI18n();
  const { tokens: tk, data } = useDash();
  const { watch } = useWatch();
  const { open } = usePanels();
  const [measure, width] = useWidth();
  const hatch = useHatchId();
  const hotApi = useHot();
  const selected = useSelectedId('move');
  const narrow = width < 640;

  const present = useMemo(() => new Set(events.map((e) => e.event_id)), [events]);
  const lanes = useMemo(() => ACTORS.filter((a) => events.some((e) => e.actor === a) || (cov && cov.byActor.has(a))), [events, cov]);
  const order = useMemo(() => [...events].sort(byDateThenId), [events]);
  const list = useMemo(() => order.map((e) => e.event_id), [order]);
  const byLane = useMemo(() => new Map(lanes.map((a) => [a, order.filter((e) => e.actor === a)])), [lanes, order]);

  const LEFT = narrow ? 58 : 122, RIGHT = 16, TOP = annotate ? 46 : 36;
  const h = TOP + lanes.length * laneHeight + 10;
  const axis = useMemo(() => timeAxis(start, end, LEFT, Math.max(LEFT + 80, width - RIGHT)), [start, end, LEFT, width]);
  const x = axis.x;
  const laneY = (a) => TOP + lanes.indexOf(a) * laneHeight + laneHeight / 2;
  const xEnd = (iso) => x(addDays(iso, 1));

  // Links: response curves. Same lane: an arc above the lane. Different lanes: an S-curve.
  const links = useMemo(() => events.filter((e) => e.responds_to && present.has(e.responds_to)).map((e) => {
    const src = events.find((s) => s.event_id === e.responds_to);
    return { id: e.event_id, source: src.event_id, e, src, lag: e.lag_days ?? Math.round((Date.parse(e.event_date) - Date.parse(src.event_date)) / 864e5), same: src.actor === e.actor };
  }), [events, present]);
  const arcH = useMemo(() => arcHeights(links.filter((l) => l.same), laneHeight * 0.62), [links, laneHeight]);

  // Highlight model: hovering a move with a chain relates the chain; otherwise the supplied `related` set stands.
  const hotId = hotApi.hot?.id && present.has(hotApi.hot.id) ? hotApi.hot.id : null;
  const hotChain = hotId ? chainOf(hotId, events) : null;
  const chainIds = hotChain && hotChain.ids.size > 1 ? hotChain.ids : null;
  const active = chainIds ?? related;
  const dimmed = (id) => !!active && !active.has(id);

  // Lag labels: shorter lags win when two labels would touch; a link too short to hold a label shows it on focus only.
  const labelPos = links.map((l) => {
    const x1 = x(l.src.event_date), x2 = x(l.e.event_date);
    const y1 = laneY(l.src.actor), y2 = laneY(l.e.actor);
    return { id: l.id, len: Math.abs(x2 - x1), x: (x1 + x2) / 2, y: l.same ? y1 - 3 - arcH.get(l.id) - 3 : (y1 + y2) / 2 - 4, priority: l.lag };
  });
  const shown = placeLabels(labelPos.filter((p) => p.len > 44));

  const statusFor = (e) => {
    const out = [];
    if (uncoveredSpans(cov, e.actor, e.event_date, e.event_date).length) out.push(t('outsideCoverage'));
    const chosen = watch.chosen.get(e.event_id);
    if (chosen) out.push(`${t('chosenInBrief', { week: chosen.week })}: ${t(`resp_${chosen.response}`)}`);
    else if (e.actor !== 'ETtoday' && watch.kindOf(e) === 'suggested') out.push(`${t('suggestedNotAssessed')}: ${t(`resp_${suggestedResponse(e, data.verdicts)}`)}`);
    return out;
  };
  const chainLines = (e) => {
    const c = chainOf(e.event_id, events);
    const out = [];
    if (c.answers) out.push(t('answersMoveLag', { who: actor(c.answers.actor), date: c.answers.event_date, n: e.lag_days ?? Math.round((Date.parse(e.event_date) - Date.parse(c.answers.event_date)) / 864e5) }));
    if (c.answeredBy.length) out.push(t('answeredTimes', { n: c.answeredBy.length, list: c.answeredBy.map((a) => `${t('dayShort', { n: a.lag_days })} (${a.event_date})`).join(', ') }));
    if (!out.length) out.push(t('noRecordedAnswer'));
    return out;
  };
  const nameOf = (e) => [
    `${related?.has(e.event_id) && relatedLabel ? `${relatedLabel} ` : ''}${e.event_date}, ${actor(e.actor)}: ${pick(e, 'summary')}.`,
    `${t(`s_${e.signal}`)}, ${t(`rel_${e.relevance}`)}.`,
    ...chainLines(e).map((l) => (l.endsWith('.') ? l : `${l}.`)),
    ...statusFor(e).map((l) => `${l}.`),
    dimmed(e.event_id) ? t('notHighlighted') : '',
  ].filter(Boolean).join(' ');

  const activate = (id, ev) => {
    if (id.startsWith('lane:')) { open('actor', id.slice(5)); return; }
    if ((ev?.metaKey || ev?.ctrlKey) && ev.type === 'click') { window.open(`${window.location.pathname}${window.location.search}#/analytics/timeline?open=move:${id}`, '_blank'); return; }
    open('move', id, { list });
  };

  const rov = useRoving({
    ids: list,
    onActivate: activate,
    onEscape: () => hotApi.clear(),
    neighbor: (id, key) => {
      if (id.startsWith('lane:')) {
        const a = id.slice(5), i = lanes.indexOf(a);
        if (key === 'ArrowRight') return byLane.get(a)?.[0]?.event_id ?? null;
        if (key === 'ArrowDown') return lanes[i + 1] ? `lane:${lanes[i + 1]}` : null;
        if (key === 'ArrowUp') return lanes[i - 1] ? `lane:${lanes[i - 1]}` : null;
        return undefined;
      }
      const e = order.find((o) => o.event_id === id);
      if (!e) return undefined;
      const lane = byLane.get(e.actor);
      if (key === 'ArrowRight') return lane[lane.indexOf(e) + 1]?.event_id ?? null;
      if (key === 'ArrowLeft') return lane[lane.indexOf(e) - 1]?.event_id ?? `lane:${e.actor}`;
      if (key === 'Home') return lane[0].event_id;
      if (key === 'End') return lane.at(-1).event_id;
      if (key === 'ArrowUp' || key === 'ArrowDown') {
        const target = byLane.get(lanes[lanes.indexOf(e.actor) + (key === 'ArrowDown' ? 1 : -1)]);
        if (!target?.length) return null;
        return [...target].sort((a, b) => Math.abs(Date.parse(a.event_date) - Date.parse(e.event_date)) - Math.abs(Date.parse(b.event_date) - Date.parse(e.event_date)))[0].event_id;
      }
      if (key === 'PageDown' || key === 'PageUp') {
        const wk = isoWeekOf(e.event_date);
        const weeks = [...new Set(order.map((o) => isoWeekOf(o.event_date)))];
        const nextWeek = weeks[weeks.indexOf(wk) + (key === 'PageDown' ? 1 : -1)];
        return nextWeek ? order.find((o) => isoWeekOf(o.event_date) === nextWeek).event_id : null;
      }
      return undefined;
    },
  });
  const handlers = useMarkHandlers(hotApi, activate);

  const hotEvent = hotId ? order.find((e) => e.event_id === hotId) : null;
  const hotAt = hotEvent ? { x: x(hotEvent.event_date), y: laneY(hotEvent.actor) } : null;

  // Hatched spans per lane. Pending collection is one band across every lane with a single label; lane spans inside it are not repeated.
  const spansFor = (a) => uncoveredSpans(cov, a, start, end).filter((s) => !(s.kind !== 'pending' && cov?.pending && s.from >= cov.pending.from && s.to <= cov.pending.to));
  const pendingSpan = cov?.pending ? uncoveredSpans(cov, 'ETtoday', start, end).find((s) => s.kind === 'pending') : null;

  const weekBands = annotate ? briefs.filter((b) => b.period_end >= start && b.period_start <= end) : [];
  const flagged = annotate && headlineId ? order.find((e) => e.event_id === headlineId) : null;

  return (
    <div ref={measure} className="relative w-full">
      <svg width={width} height={h} role="presentation" ref={rov.ref} onKeyDown={rov.onKeyDown} onFocus={rov.onFocus} onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) hotApi.hide(0); }}>
        <HatchDefs id={hatch} tk={tk} />
        {/* brief weeks: bands with the week id on top; the week picked on the stepper is emphasised */}
        {weekBands.map((b) => (
          <g key={b.week} aria-hidden>
            <rect x={x(b.period_start)} y={TOP - 4} width={Math.max(2, xEnd(b.period_end) - x(b.period_start))} height={lanes.length * laneHeight + 4} fill={tk['surface-2']} opacity={0.75} />
            <text x={(x(b.period_start) + xEnd(b.period_end)) / 2} y={TOP - 8} fontSize={10.5} fill={tk['ink-2']} textAnchor="middle" fontWeight={500}>{`W${b.week.slice(-2)}${b.status === 'draft' ? '*' : ''}`}</text>
          </g>
        ))}
        {/* lane bands, rules and labels */}
        {lanes.map((a, i) => {
          const never = cov?.byActor.get(a) && !cov.byActor.get(a).reached;
          return (
            <g key={a}>
              <rect x={0} y={TOP + i * laneHeight} width={width} height={laneHeight} fill={a === 'ETtoday' ? tk['surface-2'] : 'transparent'} />
              <line x1={LEFT} x2={width - RIGHT} y1={laneY(a)} y2={laneY(a)} stroke={tk.grid} />
              <g
                data-mid={`lane:${a}`} tabIndex={-1} role="link" aria-label={`${t('openActor', { who: actor(a) })}${never ? `. ${t('sourcesNotReached')}` : ''}`} className="vz-mark"
                onClick={() => open('actor', a)}
              >
                <rect x={0} y={TOP + i * laneHeight} width={LEFT - 4} height={laneHeight} fill="transparent" />
                {hasLogo(a) && <PlatformLogo name={a} x={6} y={laneY(a) - 7} size={14} />}
                <text x={hasLogo(a) ? 25 : 6} y={laneY(a) + 4} fontSize={narrow ? 11 : 12} fill={a === 'ETtoday' ? tk.ink : tk['ink-2']} fontWeight={a === 'ETtoday' ? 600 : 400}>{narrow ? abbr(a) : actor(a)}</text>
                {rov.active && hotApi.hot?.id === `lane:${a}` && <rect x={1} y={TOP + i * laneHeight + 1} width={LEFT - 6} height={laneHeight - 2} fill="none" stroke={tk.ink} strokeWidth={2} rx={3} />}
              </g>
              {spansFor(a).map((s, k) => {
                const x0 = Math.max(LEFT, x(s.from)), x1 = Math.min(width - RIGHT, xEnd(s.to));
                if (x1 - x0 < 1) return null;
                const label = s.kind === 'never' ? t('sourcesNotReached') : s.kind === 'before' ? t('notCollectedBefore', { date: addDays(s.to, 1).slice(5) }) : s.kind === 'after' ? t('notCollectedAfter', { date: s.from.slice(5) }) : null;
                return (
                  <g key={k} aria-hidden>
                    <rect x={x0} y={TOP + i * laneHeight + 2} width={x1 - x0} height={laneHeight - 4} fill={`url(#${hatch})`} opacity={0.9} />
                    {label && x1 - x0 > (narrow ? 70 : 96) && (
                      <text x={x0 + 5} y={laneY(a) - 8} fontSize={10.5} fill={tk['ink-2']} textAnchor="start" paintOrder="stroke" stroke={tk.surface} strokeWidth={3}>{label}</text>
                    )}
                  </g>
                );
              })}
            </g>
          );
        })}
        {pendingSpan && (
          <g aria-hidden>
            <rect x={Math.max(LEFT, x(pendingSpan.from))} y={TOP} width={Math.max(0, Math.min(width - RIGHT, xEnd(pendingSpan.to)) - Math.max(LEFT, x(pendingSpan.from)))} height={lanes.length * laneHeight} fill={`url(#${hatch})`} opacity={0.9} />
            {xEnd(pendingSpan.to) - x(pendingSpan.from) > 170 && (
              <text x={(Math.max(LEFT, x(pendingSpan.from)) + Math.min(width - RIGHT, xEnd(pendingSpan.to))) / 2} y={TOP + (lanes.length * laneHeight) / 2 + 4} fontSize={12} fill={tk.ink} textAnchor="middle" paintOrder="stroke" stroke={tk.surface} strokeWidth={4} fontWeight={500}>{t('collectionPending')}</text>
            )}
          </g>
        )}

        {weekHi && (
          <g aria-hidden>
            <rect x={x(weekStart(weekHi))} y={TOP - 4} width={Math.max(2, xEnd(weekEnd(weekHi)) - x(weekStart(weekHi)))} height={lanes.length * laneHeight + 4} fill={tk.ink} opacity={0.07} />
            <line x1={x(weekStart(weekHi))} x2={x(weekStart(weekHi))} y1={TOP - 4} y2={h - 8} stroke={tk.ink} strokeOpacity={0.5} />
            <line x1={xEnd(weekEnd(weekHi))} x2={xEnd(weekEnd(weekHi))} y1={TOP - 4} y2={h - 8} stroke={tk.ink} strokeOpacity={0.5} />
          </g>
        )}

        {/* time axis: month ticks (quarter ticks on long ranges), Monday marks at 90 days */}
        {axis.weeks.map((w) => <line key={w.date} x1={w.x} x2={w.x} y1={h - 12} y2={h - 8} stroke={tk.axis} aria-hidden />)}
        {axis.ticks.map((tk2) => (
          <g key={tk2.date} aria-hidden>
            <line x1={tk2.x} x2={tk2.x} y1={TOP - 4} y2={h - 8} stroke={tk.grid} strokeDasharray="2 3" />
            <text x={tk2.x} y={13} fontSize={11} fill={tk.muted} textAnchor="middle">{monthLabel(tk2.date, lang)}</text>
            {tk2.year && <text x={tk2.x} y={25} fontSize={10} fill={tk.muted} textAnchor="middle">{tk2.year}</text>}
          </g>
        ))}

        {/* response links */}
        {links.map((l) => {
          const x1 = x(l.src.event_date), x2 = x(l.e.event_date);
          const y1 = laneY(l.src.actor), y2 = laneY(l.e.actor);
          const on = !!chainIds && chainIds.has(l.id) && chainIds.has(l.source);
          const relatedOn = !chainIds && related && related.has(l.id) && related.has(l.source);
          const dim = !!active && !on && !relatedOn;
          const color = on || relatedOn ? tk.ink : tk.muted;
          const sw = on ? 1.8 : 1.3;
          const mx = (x1 + x2) / 2;
          const r = SIZE[l.e.relevance] / 2 + 1.5;
          let d, ux, uy, lx, ly;
          if (l.same) {
            const ah = arcH.get(l.id);
            d = `M${x1},${y1 - 3} Q${mx},${y1 - 3 - ah * 2} ${x2},${y2 - 3}`;
            ux = x2 - mx; uy = ah * 2; lx = mx; ly = y1 - 3 - ah - 3;
          } else {
            d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
            ux = x2 - mx; uy = 0; lx = mx; ly = (y1 + y2) / 2 - 4;
          }
          // Arrowhead at the answering move, so the direction is never in doubt.
          const len = Math.hypot(ux, uy) || 1;
          ux /= len; uy /= len;
          const tipX = x2 - ux * r, tipY = (l.same ? y2 - 3 : y2) - uy * r;
          const arrow = `${tipX},${tipY} ${tipX - 7 * ux - 3.4 * -uy},${tipY - 7 * uy - 3.4 * ux} ${tipX - 7 * ux + 3.4 * -uy},${tipY - 7 * uy + 3.4 * ux}`;
          return (
            <g key={`l-${l.id}`} opacity={dim ? 0.25 : 1} style={{ transition: 'opacity var(--dur-fast)' }} aria-hidden>
              <path d={d} fill="none" stroke={color} strokeWidth={sw} strokeOpacity={on || relatedOn ? 0.95 : 0.65} />
              <polygon points={arrow} fill={color} fillOpacity={on || relatedOn ? 0.95 : 0.65} />
              {(shown.has(l.id) || on) && <text x={lx} y={ly} fontSize={10.5} fill={tk['ink-2']} textAnchor="middle" paintOrder="stroke" stroke={tk.surface} strokeWidth={3}>{t('dayShort', { n: l.lag })}</text>}
            </g>
          );
        })}

        {/* moves */}
        {lanes.map((a) => byLane.get(a).map((e) => {
          const cx = x(e.event_date), cy = laneY(a);
          const id = e.event_id;
          const dim = dimmed(id);
          const ring = (hotApi.hot?.id === id && hotApi.hot.by !== 'pointer') || selected === id;
          return (
            <g key={id} role="button" aria-label={nameOf(e)} {...rov.markProps(id)} {...handlers(id)}>
              <circle cx={cx} cy={cy} r={12} fill="transparent" />
              <SignalMark signal={e.signal} x={cx} y={cy} size={SIZE[e.relevance]} high={e.relevance === 'high'} tk={tk} dim={dim} />
              {triggerIds?.has(id) && annotate && <path d={`M${cx - 3},${cy + 11} L${cx + 3},${cy + 11} L${cx},${cy + 15} Z`} fill={tk.ink} aria-hidden />}
              {ring && <MarkRing x={cx} y={cy} r={SIZE[e.relevance] / 2 + 6} tk={tk} />}
            </g>
          );
        }))}
        {flagged && (
          <g aria-hidden>
            <line x1={x(flagged.event_date)} x2={x(flagged.event_date)} y1={laneY(flagged.actor) - 9} y2={laneY(flagged.actor) - 19} stroke={tk.ink} />
            <path d={`M${x(flagged.event_date)},${laneY(flagged.actor) - 19} l9,3.5 l-9,3.5 z`} fill={tk.ink} />
            <text x={x(flagged.event_date) + 12} y={laneY(flagged.actor) - 13} fontSize={10.5} fontWeight={600} fill={tk.ink} paintOrder="stroke" stroke={tk.surface} strokeWidth={3}>{t('headlineMove')}</text>
          </g>
        )}
      </svg>
      {hotEvent && (
        <Readout at={hotAt} width={width} hotApi={hotApi}>
          <ReadoutBody
            title={<PlatformName name={hotEvent.actor} label={actor(hotEvent.actor)} />} sub={hotEvent.event_date}
            values={[pick(hotEvent, 'summary'), <span key="s" className="inline-flex flex-wrap items-center gap-x-2"><SignalLabel value={hotEvent.signal} /><span className="text-muted">{t(`rel_${hotEvent.relevance}`)}</span></span>, ...chainLines(hotEvent)]}
            status={statusFor(hotEvent)}
            source={`${hotEvent.source_name ?? ''}${hotEvent.source_tier ? ` · ${t('tierN', { n: hotEvent.source_tier })}` : ''}${detail ? ` · ${hotEvent.event_id}` : ''}`}
          />
        </Readout>
      )}
    </div>
  );
}
