import { useMemo } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { usePanels } from '../panels/context.js';
import { ACTORS } from '../lib/model.js';
import { compactCount, uploadsModel } from '../lib/viz.js';
import { ChartCard, fmt } from '../components/ui.jsx';
import { useWidth } from './common.js';
import { HatchDefs, HatchKey, Readout, ReadoutBody, useHatchId, useHot, useMarkHandlers, useRoving } from './kit.jsx';
import { PlatformName } from '../components/PlatformLogo.jsx';

/**
 * V2b: YouTube uploads per month, one small panel per outlet on a shared scale, so a bar's height means the same in every
 * panel. The month still in progress is hatched and labelled with its last day; it is never joined to a full month. The
 * Shorts share (Shorts / all uploads) is printed under each month.
 */
export function V2bScoreboard() {
  const { t, actor, detail } = useI18n();
  const { data, errors, tokens: tk, manifest } = useDash();
  const { open } = usePanels();
  const [measure, width] = useWidth();
  const hatch = useHatchId();
  const hotApi = useHot();
  const runDate = manifest?.run_date ?? data.events?.map((e) => e.event_date).sort().at(-1);
  const model = useMemo(() => uploadsModel(data.figures, runDate), [data.figures, runDate]);
  const { months, series, max } = model;
  const cols = width >= 720 ? 4 : width >= 420 ? 2 : 1;
  const gap = 16;
  const pw = Math.floor((width - gap * (cols - 1)) / Math.min(cols, Math.max(1, series.length)));
  const PH = 150, top = 26, plotH = 76;
  const rowsN = Math.ceil(series.length / cols);
  const H = rowsN * (PH + 12);
  const bw = Math.max(10, Math.min(34, (pw - 24) / Math.max(1, months.length) - 8));
  const bx = (m) => 12 + ((pw - 24) / months.length) * (months.indexOf(m) + 0.5);
  const cells = series.flatMap((s) => s.months.map((m) => ({ id: `u:${s.outlet}:${m.month}`, outlet: s.outlet, ...m })));
  const ids = cells.map((c) => c.id);
  const activate = (id) => { const o = id.split(':')[1]; if (ACTORS.includes(o)) open('actor', o); };
  const rov = useRoving({
    ids, onActivate: activate, onEscape: () => hotApi.clear(),
    neighbor: (id, key) => {
      const c = cells.find((x) => x.id === id);
      const s = series.find((x) => x.outlet === c.outlet), si = series.indexOf(s), mi = months.indexOf(c.month);
      if (key === 'ArrowRight') return s.months[mi + 1] ? `u:${c.outlet}:${months[mi + 1]}` : series[si + 1] ? `u:${series[si + 1].outlet}:${months[0]}` : null;
      if (key === 'ArrowLeft') return mi > 0 ? `u:${c.outlet}:${months[mi - 1]}` : series[si - 1] ? `u:${series[si - 1].outlet}:${months.at(-1)}` : null;
      if (key === 'ArrowDown') return series[si + cols] ? `u:${series[si + cols].outlet}:${c.month}` : null;
      if (key === 'ArrowUp') return series[si - cols] ? `u:${series[si - cols].outlet}:${c.month}` : null;
      if (key === 'Home') return ids[0];
      if (key === 'End') return ids.at(-1);
      return undefined;
    },
  });
  const handlers = useMarkHandlers(hotApi, activate);
  const hotCell = hotApi.hot ? cells.find((c) => c.id === hotApi.hot.id) : null;
  const pos = (outlet) => { const i = series.findIndex((s) => s.outlet === outlet); return { x: (i % cols) * (pw + gap), y: Math.floor(i / cols) * (PH + 12) }; };
  const cellName = (c) => `${actor(c.outlet)}, ${c.month}${c.partial ? ` (${t('monthToDate', { date: c.to })})` : ''}: ${c.all == null ? t('notMeasured') : t('uploadsN', { n: fmt.int(c.all) })}${c.share != null ? `, ${t('shortsShare', { n: c.share })}` : ''}.`;
  const partialMonth = months.find((m) => cells.some((c) => c.month === m && c.partial));
  const partialTo = cells.find((c) => c.partial)?.to;
  const summary = t('sumV2b', { n: series.length, from: months[0], to: months.at(-1), max: fmt.int(max) }) + (partialMonth ? ` ${t('partialMonthNote', { month: partialMonth, date: partialTo })}` : '');
  const yScale = (v) => (max ? (v / max) * plotH : 0);

  return (
    <ChartCard
      id="V2b" title={t('V2b')} question={t('V2bq')} plot={false} roleDesc={t('roleSmallMultiples')} keys summary={summary}
      source="figures.csv · YouTube Data API v3" asOf={runDate} ids={series.flatMap((s) => s.months.flatMap((m) => [m.allId, m.shortsId].filter(Boolean)))}
      error={errors.figures && 'figures.csv'} empty={!series.length}
      legend={<><span className="legend-item"><span className="key-solid" aria-hidden />{t('uploadsAll')}</span>{partialMonth && <HatchKey>{t('monthInProgress')}</HatchKey>}</>}
      note={t('v2bNote')}
      table={{
        columns: [{ key: 'outlet', label: t('outlet') }, { key: 'month', label: t('month') }, { key: 'all', label: t('uploadsAll'), num: true, format: (v) => (v == null ? t('notMeasured') : fmt.int(v)) }, { key: 'shorts', label: t('uploadsShorts'), num: true, format: (v) => (v == null ? t('notMeasured') : fmt.int(v)) }, { key: 'share', label: t('shortsShareCol'), num: true, format: (v) => (v == null ? '—' : `${v}%`) }, { key: 'partial', label: t('weekStatus'), format: (v, r) => (v ? t('monthToDate', { date: r.to }) : '') }],
        rows: cells.map((c) => ({ ...c })),
      }}
    >
      <div ref={measure} className="relative w-full">
        <svg width={width} height={H} role="presentation" ref={rov.ref} onKeyDown={rov.onKeyDown} onFocus={rov.onFocus} onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) hotApi.hide(0); }}>
          <HatchDefs id={hatch} tk={tk} />
          {series.map((s) => {
            const p = pos(s.outlet);
            const self = s.outlet === 'ETtoday';
            return (
              <g key={s.outlet} transform={`translate(${p.x} ${p.y})`}>
                <text x={12} y={14} fontSize={12.5} fontWeight={self ? 700 : 600} fill={tk.ink} aria-hidden>{actor(s.outlet)}</text>
                <line x1={8} x2={pw - 8} y1={top + plotH} y2={top + plotH} stroke={tk.axis} aria-hidden />
                {s.months.map((m) => {
                  const x = bx(m.month);
                  const h = yScale(m.all ?? 0);
                  const id = `u:${s.outlet}:${m.month}`;
                  const ring = hotApi.hot?.id === id && hotApi.hot.by !== 'pointer';
                  const color = self ? tk['series-1'] : tk['ink-2'];
                  return (
                    <g key={m.month} role="button" aria-label={cellName({ ...m, outlet: s.outlet })} {...rov.markProps(id)} {...handlers(id)}>
                      <rect x={x - bw / 2 - 4} y={top - 8} width={bw + 8} height={PH - top + 4} fill="transparent" />
                      {m.all == null ? (
                        <text x={x} y={top + plotH - 4} fontSize={10} textAnchor="middle" fill={tk.muted}>—</text>
                      ) : (
                        <>
                          <rect x={x - bw / 2} y={top + plotH - h} width={bw} height={Math.max(1, h)} fill={m.partial ? `url(#${hatch})` : color} fillOpacity={self || m.partial ? 1 : 0.7} stroke={m.partial ? color : 'none'} strokeWidth={1.5} strokeDasharray={m.partial ? '3 2' : undefined} />
                          <text x={x} y={top + plotH - h - 4} fontSize={10.5} textAnchor="middle" fill={tk.ink} className="tnum">{compactCount(m.all)}</text>
                        </>
                      )}
                      <text x={x} y={top + plotH + 14} fontSize={10.5} textAnchor="middle" fill={tk.muted}>{m.month.slice(5)}{m.partial ? '*' : ''}</text>
                      <text x={x} y={top + plotH + 28} fontSize={10.5} textAnchor="middle" fill={tk['ink-2']} className="tnum">{m.share != null ? `${m.share}%` : '—'}</text>
                      {ring && <rect x={x - bw / 2 - 3} y={top - 6} width={bw + 6} height={plotH + 40} rx={3} fill="none" stroke={tk.ink} strokeWidth={2} />}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
        {hotCell && (
          <Readout at={{ x: pos(hotCell.outlet).x + bx(hotCell.month), y: pos(hotCell.outlet).y + top + plotH - yScale(hotCell.all ?? 0) }} width={width} hotApi={hotApi}>
            <ReadoutBody
              title={<PlatformName name={hotCell.outlet} label={actor(hotCell.outlet)} />} sub={hotCell.month}
              values={[hotCell.all == null ? t('notMeasured') : t('uploadsN', { n: fmt.int(hotCell.all) }), hotCell.share != null ? `${t('shortsShare', { n: hotCell.share })} (${fmt.int(hotCell.shorts)} / ${fmt.int(hotCell.all)})` : null]}
              status={[hotCell.partial ? t('monthToDate', { date: hotCell.to }) : null]}
              source={detail ? [hotCell.allId, hotCell.shortsId].filter(Boolean).join(' · ') : 'YouTube Data API v3'} hint={ACTORS.includes(hotCell.outlet)}
            />
          </Readout>
        )}
        {partialMonth && <p className="text-label text-muted mt-1">* {t('partialMonthNote', { month: partialMonth, date: partialTo })}</p>}
      </div>
    </ChartCard>
  );
}
