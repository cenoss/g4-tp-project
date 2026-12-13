import { useMemo, useRef } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, useXAxisScale, useYAxisScale } from 'recharts';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { usePanels } from '../panels/context.js';
import { setQuery, useRoute } from '../lib/route.js';
import { ACTORS } from '../lib/model.js';
import { appRatings, c1Model, c1Sentence, compactCount, figuresOf, ratingText, signedPts, yearChange, youtubeSnapshot } from '../lib/viz.js';
import { ChartCard, ChartTooltip, LegendItem, ToggleButton, fmt } from '../components/ui.jsx';
import { MARGIN, OUTLET_TOKEN, axisProps, gridProps, useWidth } from './common.js';
import { Readout, ReadoutBody, useHot, useMarkHandlers, useRoving } from './kit.jsx';
import { PlatformLogo, PlatformName, hasLogo } from '../components/PlatformLogo.jsx';

const per = (s) => String(s);
const anyUnverified = (rows) => rows.some((f) => !f.checked_by);
const figs = (data, metric, subject) => figuresOf(data.figures, metric, subject);
const clampTo = (v, list, fallback) => (list.includes(v) ? v : fallback);

/** Brand label with its logo, drawn inside an SVG. */
function BrandLabel({ name, x, y, tk, narrow }) {
  const { actor } = useI18n();
  const self = name === 'ETtoday';
  const text = narrow && name.length > 8 ? `${name.slice(0, 7)}…` : actor(name);
  return (
    <g aria-hidden>
      {hasLogo(name) && !narrow && <PlatformLogo name={name} x={x} y={y - 7} size={14} />}
      <text x={x + (hasLogo(name) && !narrow ? 19 : 0)} y={y + 4} fontSize={12} fill={self ? tk.ink : tk['ink-2']} fontWeight={self ? 700 : 400}>{text}</text>
    </g>
  );
}

/**
 * C1: weekly use and trust by brand as a dot plot, one dot per survey year. Brand order is fixed (by the latest year's use)
 * so a row never moves; the year picked fills its dot and, under Compare, prints its change from the year before. A brand with
 * no figure for a measure is marked "Not measured", never drawn at zero. Left and right arrows step the year.
 */
export function C1UseTrust() {
  const { t, actor, detail } = useI18n();
  const { data, errors, tokens: tk } = useDash();
  const { open } = usePanels();
  const q = useRoute().query;
  const [measure, width] = useWidth();
  const wrapRef = useRef(null);
  const hotApi = useHot();
  const model = useMemo(() => c1Model(data.figures), [data.figures]);
  const years = model.years;
  const yearRaw = q.get('c1y');
  const year = clampTo(yearRaw, years, years.at(-1));
  const compare = q.get('c1cmp') === '1';
  const ignored = (yearRaw && yearRaw !== year) || (q.get('c1cmp') && q.get('c1cmp') !== '1');
  const use = figs(data, 'weekly_use_pct');
  const sentence = useMemo(() => c1Sentence(model, year), [model, year]);

  const rows = model.brands;
  const narrow = width < 560;
  const labelW = narrow ? 64 : 116;
  const sideBySide = width >= 640;
  const RH = 32, PH = rows.length * RH + 44;
  const vmax = Math.max(60, Math.ceil(Math.max(0, ...rows.flatMap((r) => [...Object.values(r.use), ...Object.values(r.trust)])) / 10) * 10);
  const panels = [{ key: 'use', title: t('weeklyUse') }, { key: 'trust', title: t('trust') }];
  const gap = 24;
  const pw = sideBySide ? (width - labelW - gap - 60) / 2 : width - labelW - 56;
  const px = (i) => (sideBySide ? labelW + i * (pw + gap) : labelW);
  const py = (i) => (sideBySide ? 0 : i * PH);
  const H = sideBySide ? PH : PH * 2;
  const xOf = (v, i) => px(i) + (v / vmax) * pw;
  const ticks = [0, vmax / 2, vmax];
  const idOf = (brand) => `r:${brand}`;
  const list = rows.map((r) => idOf(r.brand));

  const setYear = (y) => setQuery({ c1y: y === years.at(-1) ? null : y }, { replace: true });
  const activate = (id) => { const b = id.slice(2); if (ACTORS.includes(b)) open('actor', b); };
  const rov = useRoving({
    ids: list, onActivate: activate, onEscape: () => hotApi.clear(),
    neighbor: (id, key) => {
      const i = list.indexOf(id);
      if (key === 'ArrowDown') return list[i + 1] ?? null;
      if (key === 'ArrowUp') return list[i - 1] ?? null;
      if (key === 'Home') return list[0];
      if (key === 'End') return list.at(-1);
      if (key === 'ArrowRight' || key === 'ArrowLeft') { const y = years[years.indexOf(year) + (key === 'ArrowRight' ? 1 : -1)]; if (y) setYear(y); return null; }
      return undefined;
    },
  });
  const handlers = useMarkHandlers(hotApi, activate);
  const hotRow = hotApi.hot ? rows.find((r) => idOf(r.brand) === hotApi.hot.id) : null;
  const hotIdx = hotRow ? rows.indexOf(hotRow) : -1;
  const hotAt = hotRow ? { x: sideBySide ? px(1) - gap / 2 : labelW + pw / 2, y: 26 + hotIdx * RH } : null;

  const describeRow = (r) => {
    const parts = (m) => years.map((y) => `${y}: ${r[m][y] != null ? `${r[m][y]}%` : t('notMeasured')}`).join(', ');
    return `${actor(r.brand)}. ${t('weeklyUse')} ${parts('use')}. ${t('trust')} ${parts('trust')}.`;
  };
  const summary = sentence ? c1Text(t, sentence, true) : t('sumC1', { n: rows.length, from: years[0], to: years.at(-1) });
  const sentenceLine = sentence ? c1Text(t, sentence, false) : null;
  const unmeasured = rows.filter((r) => Object.keys(r.trust).length === 0).map((r) => actor(r.brand));

  const cellText = (r, m, y) => {
    const v = r[m][y];
    if (v == null) return null;
    const ch = compare ? yearChange(r, m, y, years) : null;
    return `${v}${ch ? ` (${signedPts(ch.pts)})` : ''}`;
  };

  return (
    <ChartCard
      id="C1" className="lg:col-span-2" title={t('C1')} question={t('C1q')} titleAsQuestion={false} plot={false} roleDesc={t('roleDotPlot')} keys summary={summary} ignored={ignored}
      source="figures.csv · Reuters Institute DNR" asOf={year} indicative unverified={anyUnverified(use)} ids={use.filter((f) => per(f.period) === year).map((f) => f.figure_id)}
      error={errors.figures && 'figures.csv'} empty={!rows.length}
      takeaway={sentenceLine}
      toolbar={(
        <>
          {years.length > 1 && (
            <div className="inline-flex items-center gap-1" role="group" aria-label={t('year')}>
              {years.map((y) => <ToggleButton key={y} pressed={y === year} onClick={() => setYear(y)}>{y}</ToggleButton>)}
            </div>
          )}
          {years.length > 1 && <ToggleButton pressed={compare} onClick={() => setQuery({ c1cmp: compare ? null : '1' }, { replace: true })}>{t('compareYears')}</ToggleButton>}
        </>
      )}
      legend={<>
        <span className="legend-item"><svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="4.5" fill={tk['series-1']} /></svg>{t('keyYearPicked')}</span>
        <span className="legend-item"><svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="3.5" fill="none" stroke={tk['ink-2']} strokeWidth="1.5" /></svg>{t('keyOtherYears')}</span>
      </>}
      note={t('c1Caution')}
      table={{
        columns: [
          { key: 'brand', label: t('outlet') },
          ...years.flatMap((y) => [
            { key: `use${y}`, label: `${t('weeklyUse')} ${y}`, num: true, format: (v) => (v == null ? t('notMeasured') : fmt.pct(v, 0)) },
            { key: `trust${y}`, label: `${t('trust')} ${y}`, num: true, format: (v) => (v == null ? t('notMeasured') : fmt.pct(v, 0)) },
          ]),
        ],
        rows: rows.map((r) => ({ brand: r.brand, ...Object.fromEntries(years.flatMap((y) => [[`use${y}`, r.use[y] ?? null], [`trust${y}`, r.trust[y] ?? null]])) })),
      }}
    >
      <div ref={(el) => { measure(el); wrapRef.current = el; }} className="relative w-full">
        <svg width={width} height={H} role="presentation" ref={rov.ref} onKeyDown={rov.onKeyDown} onFocus={rov.onFocus} onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) hotApi.hide(0); }}>
          {panels.map((p, i) => (
            <g key={p.key} transform={`translate(0 ${py(i)})`}>
              <text x={px(i)} y={11} fontSize={12} fontWeight={600} fill={tk.ink} aria-hidden>{p.title}</text>
              {ticks.map((tick) => (
                <g key={tick} aria-hidden>
                  <line x1={xOf(tick, i)} x2={xOf(tick, i)} y1={20} y2={20 + rows.length * RH} stroke={tk.grid} />
                  <text x={xOf(tick, i)} y={20 + rows.length * RH + 14} fontSize={10.5} textAnchor="middle" fill={tk.muted}>{tick}%</text>
                </g>
              ))}
              {rows.map((r, k) => {
                const cy = 20 + k * RH + RH / 2;
                const self = r.brand === 'ETtoday';
                const color = self ? tk['series-1'] : tk['ink-2'];
                const vals = years.filter((y) => r[p.key][y] != null);
                const emph = r[p.key][year];
                return (
                  <g key={r.brand} aria-hidden>
                    {(sideBySide ? i === 0 : true) && <BrandLabel name={r.brand} x={4} y={cy} tk={tk} narrow={narrow} />}
                    {vals.length === 0 ? (
                      <text x={px(i) + 4} y={cy + 4} fontSize={11.5} fill={tk.muted} fontStyle="italic">{t('notMeasured')}</text>
                    ) : (
                      <>
                        {vals.length > 1 && <line x1={xOf(r[p.key][vals[0]], i)} x2={xOf(r[p.key][vals.at(-1)], i)} y1={cy} y2={cy} stroke={tk.rule} strokeWidth={2} />}
                        {vals.filter((y) => y !== year).map((y) => <circle key={y} cx={xOf(r[p.key][y], i)} cy={cy} r={3.5} fill={tk.surface} stroke={color} strokeWidth={1.5} />)}
                        {emph != null && <circle className="c1-dot" cx={xOf(emph, i)} cy={cy} r={5} fill={color} stroke={tk.surface} strokeWidth={1} />}
                        {emph != null && <text className="c1-lab" x={xOf(emph, i)} y={cy - 9} fontSize={11.5} fontWeight={self ? 700 : 500} textAnchor="middle" fill={tk.ink} paintOrder="stroke" stroke={tk.surface} strokeWidth={3}>{cellText(r, p.key, year)}</text>}
                        {emph == null && <text x={xOf(vals.at(-1), i) + 9} y={cy + 4} fontSize={10.5} fill={tk.muted}>{t('noYearFigure', { year })}</text>}
                      </>
                    )}
                  </g>
                );
              })}
            </g>
          ))}
          {/* one focus target per brand row, spanning both panels; the label and dots are read out through it */}
          {rows.map((r, k) => (
            <g key={`t-${r.brand}`} role="button" aria-label={`${describeRow(r)}${ACTORS.includes(r.brand) ? ` ${t('openActor', { who: actor(r.brand) })}` : ''}`} {...rov.markProps(idOf(r.brand))} {...handlers(idOf(r.brand))}>
              <rect x={0} y={20 + k * RH} width={width} height={RH} fill="transparent" />
            </g>
          ))}
        </svg>
        {hotRow && (
          <Readout at={hotAt} width={width} hotApi={hotApi}>
            <ReadoutBody
              title={<PlatformName name={hotRow.brand} label={actor(hotRow.brand)} />}
              values={['use', 'trust'].map((m) => (
                <span key={m} className="tnum">{m === 'use' ? t('weeklyUse') : t('trust')}: {years.map((y) => `${y} ${hotRow[m][y] != null ? `${hotRow[m][y]}%` : '—'}`).join(' · ')}</span>
              ))}
              status={[Object.keys(hotRow.trust).length === 0 ? t('trustNotMeasured') : null]}
              source={detail ? [...Object.values(hotRow.useIds), ...Object.values(hotRow.trustIds)].join(' · ') : undefined}
              hint={ACTORS.includes(hotRow.brand)}
            />
          </Readout>
        )}
        {unmeasured.length > 0 && <p className="text-label text-muted mt-1">{t('trustMissingFor', { list: unmeasured.join(', ') })}</p>}
      </div>
    </ChartCard>
  );
}

/** The C1 sentence is built from the loaded figures only; a difference is left out when the earlier year has no figure. */
function c1Text(t, s, plain) {
  const d = (x) => (x ? ` (${t('ptsFrom', { pts: signedPts(x.pts), prev: x.prev })})` : '');
  return t(plain ? 'c1SumLine' : 'c1Line', { year: s.year, use: s.use, trust: s.trust, useD: d(s.useDelta), trustD: d(s.trustDelta) });
}

const CHANNELS = [['direct', 'owned-1'], ['app', 'owned-2'], ['search', 'series-2'], ['social', 'series-4']];

/** C2 traffic mix has no rows in this release, so Analytics lists it under "Awaiting data". It renders only when rows exist. */
export function c2Rows(data) {
  const mix = figs(data, 'traffic_share_pct', 'ETtoday');
  return [...new Set(mix.map((f) => per(f.period)))].sort().map((year) => ({
    year, ...Object.fromEntries(CHANNELS.map(([c]) => [c, mix.find((f) => per(f.period) === year && f.detail === c)?.value ?? null])),
  }));
}

export function C2TrafficMix() {
  const { t } = useI18n();
  const { data, errors, tokens: tk } = useDash();
  const mix = figs(data, 'traffic_share_pct', 'ETtoday');
  const rows = c2Rows(data);
  if (!rows.length) return null;
  return (
    <ChartCard
      id="C2" title={t('C2')} question={t('C2q')} source="figures.csv · EMI annual report (MOPS)" asOf={rows.at(-1)?.year} indicative unverified={anyUnverified(mix)}
      ids={mix.map((f) => f.figure_id)} note={t('c2Note')} plot={false} roleDesc={t('roleTable')}
      error={errors.figures && 'figures.csv'} summary={t('sumC2', { n: rows.length })}
      table={{ columns: [{ key: 'year', label: t('year') }, ...CHANNELS.map(([c]) => ({ key: c, label: t(`ch_${c}`), num: true, format: (v) => (v == null ? t('notMeasured') : fmt.pct(v)) }))], rows }}
    >
      <div className="flex flex-col gap-2">
        {rows.map((r) => (
          <div key={r.year} className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-2">
            <span className="tnum text-meta text-muted">{r.year}</span>
            <div className="flex h-7 rounded overflow-hidden" role="img" aria-label={CHANNELS.map(([c]) => `${t(`ch_${c}`)} ${r[c] ?? t('notMeasured')}`).join(', ')}>
              {CHANNELS.map(([c, tok]) => r[c] != null && <div key={c} style={{ width: `${r[c]}%`, background: tk[tok] }} className="text-label text-on-ink grid place-items-center">{r[c] >= 7 ? `${fmt.num(r[c])}%` : ''}</div>)}
            </div>
          </div>
        ))}
      </div>
      <div className="legend mt-2">{CHANNELS.map(([c, tok]) => <LegendItem key={c} color={tk[tok]}>{t(`ch_${c}`)}</LegendItem>)}</div>
    </ChartCard>
  );
}

/**
 * C3: YouTube subscribers and lifetime views, one snapshot, outlets sorted by subscribers, bars from zero with their value
 * printed. Nothing joins two dates. With two or more dates the same card shows the subscribers line chart instead.
 */
export function C3YouTube() {
  const { t, actor, detail } = useI18n();
  const { data, errors, tokens: tk } = useDash();
  const { open } = usePanels();
  const [measure, width] = useWidth();
  const hotApi = useHot();
  const snap = useMemo(() => youtubeSnapshot(data.figures), [data.figures]);
  const subs = figs(data, 'youtube_subscribers');
  const multi = snap.dates.length >= 2;
  const rows = snap.rows;
  const narrow = width < 520;
  const labelW = narrow ? 70 : 120;
  const sideBySide = width >= 640;
  const pw = sideBySide ? (width - labelW - 36 - 70) / 2 : width - labelW - 80;
  const RH = 30;
  const maxS = Math.max(1, ...rows.map((r) => r.subs)), maxV = Math.max(1, ...rows.map((r) => r.views ?? 0));
  const colorOf = (o) => (o === 'ETtoday' ? tk['series-1'] : tk['ink-2']);
  const idOf = (o) => `b:${o}`;
  const list = rows.map((r) => idOf(r.outlet));
  const activate = (id) => { const o = id.slice(2); if (ACTORS.includes(o)) open('actor', o); };
  const rov = useRoving({
    ids: list, onActivate: activate, onEscape: () => hotApi.clear(),
    neighbor: (id, key) => { const i = list.indexOf(id); return key === 'ArrowDown' ? list[i + 1] ?? null : key === 'ArrowUp' ? list[i - 1] ?? null : key === 'Home' ? list[0] : key === 'End' ? list.at(-1) : undefined; },
  });
  const handlers = useMarkHandlers(hotApi, activate);
  const hotRow = hotApi.hot ? rows.find((r) => idOf(r.outlet) === hotApi.hot.id) : null;
  const H = (sideBySide ? 1 : 2) * (rows.length * RH + 30);
  const first = rows[0], last = rows.at(-1);
  const summary = rows.length ? t('sumC3', { n: rows.length, date: snap.date, top: actor(first.outlet), topN: compactCount(first.subs), self: compactCount(rows.find((r) => r.outlet === 'ETtoday')?.subs) }) : '';

  // The line chart used once two dates exist (kept from the original card).
  const lineRows = useMemo(() => {
    const m = new Map();
    for (const f of subs) { const k = per(f.period); if (!m.has(k)) m.set(k, { period: k }); m.get(k)[f.subject] = f.value; }
    return [...m.values()].sort((a, b) => a.period.localeCompare(b.period));
  }, [subs]);
  const outlets = rows.map((r) => r.outlet);

  const table = multi
    ? { columns: [{ key: 'period', label: t('date') }, ...outlets.map((o) => ({ key: o, label: o, num: true, format: (v) => fmt.int(v) }))], rows: [...lineRows].reverse() }
    : {
      columns: [
        { key: 'outlet', label: t('outlet') },
        { key: 'subs', label: t('subscribers'), num: true, format: (v) => fmt.int(v) },
        { key: 'views', label: t('lifetimeViews'), num: true, format: (v) => (v == null ? t('notMeasured') : fmt.int(v)) },
        { key: 'date', label: t('date') },
      ],
      rows: rows.map((r) => ({ outlet: r.outlet, subs: r.subs, views: r.views, date: snap.date })),
    };

  const bar = (r, k, value, max, i, key) => {
    const w = value == null ? 0 : Math.max(2, (value / max) * pw);
    const y = k * RH + 6;
    const x0 = sideBySide ? labelW + i * (pw + 36) : labelW;
    return (
      <g key={`${key}-${r.outlet}`} aria-hidden>
        {value == null
          ? <text x={x0} y={y + 16} fontSize={11.5} fill={tk.muted} fontStyle="italic">{t('notMeasured')}</text>
          : <><rect x={x0} y={y} width={w} height={RH - 12} rx={2} fill={colorOf(r.outlet)} fillOpacity={r.outlet === 'ETtoday' ? 1 : 0.6} /><text x={x0 + w + 6} y={y + 13} fontSize={12} fontWeight={r.outlet === 'ETtoday' ? 700 : 500} fill={tk.ink} className="tnum">{compactCount(value)}</text></>}
      </g>
    );
  };

  return (
    <ChartCard
      id="C3" title={t('C3')} question={t('C3q')} source="figures.csv · YouTube Data API v3" asOf={snap.date} unverified={anyUnverified(subs)}
      ids={rows.flatMap((r) => [r.subsId, r.viewsId].filter(Boolean))} plot={multi} roleDesc={multi ? t('roleLine') : t('roleBars')} keys={!multi} summary={summary}
      error={errors.figures && 'figures.csv'} empty={!rows.length}
      legend={multi ? outlets.map((o) => <LegendItem key={o} color={tk[OUTLET_TOKEN[o]]} kind="line">{o}</LegendItem>) : <><LegendItem color={tk['series-1']}>ETtoday</LegendItem><LegendItem color={tk['ink-2']}>{t('otherOutlets')}</LegendItem></>}
      note={multi ? null : t('c3Snapshot', { date: snap.date })}
      table={table}
    >
      {multi ? (
        <ResponsiveContainer>
          <LineChart data={lineRows} margin={{ ...MARGIN, right: 96 }} accessibilityLayer={false}>
            <CartesianGrid {...gridProps(tk)} />
            <XAxis dataKey="period" {...axisProps(tk)} minTickGap={40} />
            <YAxis {...axisProps(tk)} axisLine={false} width={44} tickFormatter={(v) => `${(v / 1e6).toFixed(1)}M`} />
            <Tooltip content={<ChartTooltip valueFormatter={(v) => fmt.millions(v)} />} />
            {outlets.map((o) => <Line key={o} dataKey={o} name={o} type="monotone" dot={false} stroke={tk[OUTLET_TOKEN[o]]} strokeWidth={o === 'ETtoday' ? 2.5 : 1.75} isAnimationActive={false} />)}
            <EndLabels last={lineRows.at(-1)} keys={outlets} colorOf={(o) => tk[OUTLET_TOKEN[o]]} />
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <div ref={measure} className="relative w-full">
          <svg width={width} height={H} role="presentation" ref={rov.ref} onKeyDown={rov.onKeyDown} onFocus={rov.onFocus} onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) hotApi.hide(0); }}>
            {[['subs', t('subscribers'), maxS], ['views', t('lifetimeViews'), maxV]].map(([key, title, max], i) => (
              <g key={key} transform={sideBySide ? undefined : `translate(0 ${i * (rows.length * RH + 30)})`}>
                <text x={sideBySide ? labelW + i * (pw + 36) : labelW} y={14} fontSize={12} fontWeight={600} fill={tk.ink} aria-hidden>{title}</text>
                <g transform="translate(0 20)">
                  <line x1={sideBySide ? labelW + i * (pw + 36) : labelW} x2={sideBySide ? labelW + i * (pw + 36) : labelW} y1={0} y2={rows.length * RH} stroke={tk.axis} aria-hidden />
                  {rows.map((r, k) => (
                    <g key={r.outlet}>
                      {(sideBySide ? i === 0 : true) && <BrandLabel name={r.outlet} x={4} y={k * RH + 15} tk={tk} narrow={narrow} />}
                      {bar(r, k, key === 'subs' ? r.subs : r.views, max, i, key)}
                    </g>
                  ))}
                </g>
              </g>
            ))}
            {rows.map((r, k) => (
              <g key={`t-${r.outlet}`} role="button" aria-label={`${actor(r.outlet)}. ${t('subscribers')} ${compactCount(r.subs)}. ${t('lifetimeViews')} ${r.views == null ? t('notMeasured') : compactCount(r.views)}. ${snap.date}.${ACTORS.includes(r.outlet) ? ` ${t('openActor', { who: actor(r.outlet) })}` : ''}`} {...rov.markProps(idOf(r.outlet))} {...handlers(idOf(r.outlet))}>
                <rect x={0} y={20 + k * RH} width={width} height={RH} fill="transparent" />
              </g>
            ))}
          </svg>
          {hotRow && (
            <Readout at={{ x: labelW + 30, y: 20 + rows.indexOf(hotRow) * RH + RH / 2 }} width={width} hotApi={hotApi}>
              <ReadoutBody
                title={<PlatformName name={hotRow.outlet} label={actor(hotRow.outlet)} />} sub={snap.date}
                values={[<span key="s" className="tnum">{t('subscribers')}: {fmt.int(hotRow.subs)}</span>, <span key="v" className="tnum">{t('lifetimeViews')}: {hotRow.views == null ? t('notMeasured') : fmt.int(hotRow.views)}</span>]}
                source={detail ? [hotRow.subsId, hotRow.viewsId].filter(Boolean).join(' · ') : 'YouTube Data API v3'} hint={ACTORS.includes(hotRow.outlet)}
              />
            </Readout>
          )}
        </div>
      )}
    </ChartCard>
  );
}

/** Direct labels at the right end of each line, pushed apart so close values do not print on top of each other. */
function EndLabels({ last, keys, colorOf, gap = 13 }) {
  const x = useXAxisScale();
  const y = useYAxisScale();
  if (!x || !y || !last) return null;
  const x0 = x(last.period) + 6;
  const placed = keys.filter((k) => last[k] != null).map((k) => ({ k, y: y(last[k]) + 4 })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < placed.length; i++) placed[i].y = Math.max(placed[i].y, placed[i - 1].y + gap);
  return (
    <g aria-hidden>
      {placed.map(({ k, y: ty }) => (
        <g key={k}>
          {hasLogo(k) && <PlatformLogo name={k} x={x0} y={ty - 11} size={14} />}
          <text x={hasLogo(k) ? x0 + 18 : x0} y={ty} fontSize={12} fill={colorOf(k)} fontWeight={600}>{k}</text>
        </g>
      ))}
    </g>
  );
}

/**
 * C4: app store ratings as reported, on a fixed 1-5 axis. App Store is a filled dot, Google Play a ring. A store with no
 * figure is a labelled gap you can focus, never a dot at the left edge. The rating counts are not in the data, so a rating
 * is shown without one and the chart says so.
 */
export function C4AppRatings() {
  const { t, actor, detail } = useI18n();
  const { data, errors, tokens: tk } = useDash();
  const [measure, width] = useWidth();
  const hotApi = useHot();
  const model = useMemo(() => appRatings(data.figures), [data.figures]);
  const rows = model.rows;
  const narrow = width < 520;
  const labelW = narrow ? 70 : 120;
  const RH = 46;
  const pw = Math.max(80, width - labelW - 40);
  const xOf = (v) => labelW + ((v - 1) / 4) * pw;
  const slots = rows.flatMap((r) => ['app_store', 'google_play'].map((s) => ({ id: `a:${r.outlet}:${s}`, outlet: r.outlet, store: s, fig: r[s] })));
  const rov = useRoving({
    ids: slots.map((s) => s.id), onActivate: () => {}, onEscape: () => hotApi.clear(),
    neighbor: (id, key) => {
      const i = slots.findIndex((s) => s.id === id);
      if (key === 'ArrowDown') return slots[i + 2]?.id ?? null;
      if (key === 'ArrowUp') return slots[i - 2]?.id ?? null;
      if (key === 'ArrowRight') return i % 2 === 0 ? slots[i + 1].id : null;
      if (key === 'ArrowLeft') return i % 2 === 1 ? slots[i - 1].id : null;
      return undefined;
    },
  });
  const handlers = useMarkHandlers(hotApi, () => {});
  const hotSlot = hotApi.hot ? slots.find((s) => s.id === hotApi.hot.id) : null;
  const storeName = (s) => t(s === 'app_store' ? 'appStore' : 'googlePlay');
  const slotText = (s) => (s.fig ? `${storeName(s.store)} ${ratingText(s.fig.value)} / 5` : t('noFigureFor', { what: storeName(s.store) }));
  const all = rows.flatMap((r) => [r.app_store, r.google_play]).filter(Boolean);
  const summary = rows.length ? t('sumC4', { n: rows.length, date: model.date }) : '';

  return (
    <ChartCard
      id="C4" title={t('C4')} question={t('C4q')} source="figures.csv · Apple App Store · Google Play" asOf={model.date} unverified={anyUnverified(all)}
      ids={all.map((f) => f.figure_id)} plot={false} roleDesc={t('roleDotPlot')} keys summary={summary}
      error={errors.figures && 'figures.csv'} empty={!rows.length} note={t('c4Note')}
      legend={<>
        <span className="legend-item"><svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="4.5" fill={tk.ink} /></svg>{t('appStore')}</span>
        <span className="legend-item"><svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="3.8" fill="none" stroke={tk.ink} strokeWidth="1.8" /></svg>{t('googlePlay')}</span>
      </>}
      table={{
        columns: [{ key: 'outlet', label: t('outlet') }, { key: 'app_store', label: t('appStore'), num: true, format: (v) => (v == null ? t('notMeasured') : ratingText(v)) }, { key: 'google_play', label: t('googlePlay'), num: true, format: (v) => (v == null ? t('notMeasured') : ratingText(v)) }, { key: 'date', label: t('date') }],
        rows: rows.map((r) => ({ outlet: r.outlet, app_store: r.app_store?.value ?? null, google_play: r.google_play?.value ?? null, date: model.date })),
      }}
    >
      <div ref={measure} className="relative w-full">
        <svg width={width} height={rows.length * RH + 34} role="presentation" ref={rov.ref} onKeyDown={rov.onKeyDown} onFocus={rov.onFocus} onBlur={(ev) => { if (!ev.currentTarget.contains(ev.relatedTarget)) hotApi.hide(0); }}>
          {[1, 2, 3, 4, 5].map((v) => (
            <g key={v} aria-hidden>
              <line x1={xOf(v)} x2={xOf(v)} y1={4} y2={rows.length * RH + 4} stroke={tk.grid} />
              <text x={xOf(v)} y={rows.length * RH + 20} fontSize={11} textAnchor="middle" fill={tk.muted}>{v}</text>
            </g>
          ))}
          {rows.map((r, k) => {
            const cy = 4 + k * RH + RH / 2;
            return (
              <g key={r.outlet}>
                <BrandLabel name={r.outlet} x={4} y={cy} tk={tk} narrow={narrow} />
                {['app_store', 'google_play'].map((s, si) => {
                  const slot = slots[k * 2 + si];
                  const hollow = s === 'google_play';
                  const dy = si === 0 ? -9 : 9;
                  const ring = hotApi.hot?.id === slot.id && hotApi.hot.by !== 'pointer';
                  return (
                    <g key={s} role="button" aria-label={`${actor(r.outlet)}. ${slotText(slot)}. ${model.date}.`} {...rov.markProps(slot.id)} {...handlers(slot.id)}>
                      <rect x={labelW - 6} y={cy - 22 + (si ? 22 : 0)} width={pw + 12} height={22} fill="transparent" />
                      {slot.fig ? (
                        <>
                          <circle cx={xOf(slot.fig.value)} cy={cy + dy} r={5} fill={hollow ? tk.surface : tk.ink} stroke={tk.ink} strokeWidth={hollow ? 2 : 1} />
                          <text x={xOf(slot.fig.value) + 10} y={cy + dy + 4} fontSize={11.5} fill={tk.ink} className="tnum">{ratingText(slot.fig.value)}</text>
                        </>
                      ) : (
                        <text x={labelW + 6} y={cy + dy + 4} fontSize={11} fill={tk.muted} fontStyle="italic">{t('noFigureFor', { what: storeName(s) })}</text>
                      )}
                      {ring && <circle cx={slot.fig ? xOf(slot.fig.value) : labelW + 2} cy={cy + dy} r={9} fill="none" stroke={tk.ink} strokeWidth={2} />}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
        {hotSlot && (
          <Readout at={{ x: hotSlot.fig ? xOf(hotSlot.fig.value) : labelW, y: 4 + rows.findIndex((r) => r.outlet === hotSlot.outlet) * RH + RH / 2 }} width={width} hotApi={hotApi}>
            <ReadoutBody
              title={<PlatformName name={hotSlot.outlet} label={actor(hotSlot.outlet)} />} sub={model.date}
              values={[<span key="v" className="tnum">{slotText(hotSlot)}</span>]}
              status={[hotSlot.fig ? t('ratingCountsMissing') : null]}
              source={detail && hotSlot.fig ? hotSlot.fig.figure_id : undefined} hint={false}
            />
          </Readout>
        )}
      </div>
    </ChartCard>
  );
}
