import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, useXAxisScale, useYAxisScale,
} from 'recharts';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { ChartCard, ChartTooltip, LegendItem, fmt } from '../components/ui.jsx';
import { MARGIN, OUTLET_TOKEN, axisProps, gridProps } from './common.js';
import { PlatformLogo, hasLogo } from '../components/PlatformLogo.jsx';

const per = (s) => String(s);
const anyUnverified = (rows) => rows.some((f) => !f.checked_by);
const figs = (data, metric, subject) => (data.figures ?? []).filter((f) => f.metric === metric && (!subject || f.subject === subject));

/** C1 — weekly use and trust by brand (grouped bar), one survey year at a time. */
export function C1UseTrust() {
  const { t } = useI18n();
  const { data, errors, tokens: tk } = useDash();
  const use = figs(data, 'weekly_use_pct');
  const years = [...new Set(use.map((f) => per(f.period)))].sort();
  const [year, setYear] = useState(null);
  const y = year ?? years.at(-1);
  const rows = useMemo(() => use.filter((f) => per(f.period) === y).map((f) => ({
    brand: f.subject, use: f.value,
    trust: figs(data, 'trust_pct', f.subject).find((x) => per(x.period) === y)?.value ?? null,
    ids: [f.figure_id],
  })).sort((a, b) => b.use - a.use), [use, data, y]);

  return (
    <ChartCard
      id="C1" title={t('C1')} question={t('C1q')} source="figures.csv · Reuters Institute DNR" asOf={y} indicative unverified={anyUnverified(use)}
      error={errors.figures && 'figures.csv'} empty={!rows.length}
      controls={years.length > 1 && (
        <label className="flex items-center gap-2 text-meta text-muted">{t('year')}
          <select className="select" value={y} onChange={(e) => setYear(e.target.value)}>{years.map((v) => <option key={v}>{v}</option>)}</select>
        </label>
      )}
      legend={<><LegendItem color={tk['series-1']}>{t('weeklyUse')}</LegendItem><LegendItem color={tk['neutral-1']}>{t('trust')}</LegendItem></>}
      table={{ columns: [
        { key: 'brand', label: t('outlet') },
        { key: 'use', label: t('weeklyUse'), num: true, format: (v) => fmt.pct(v, 0) },
        { key: 'trust', label: t('trust'), num: true, format: (v) => fmt.pct(v, 0) },
      ], rows }}
    >
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ ...MARGIN, top: 18, bottom: 22 }} barGap={2}>
          <CartesianGrid {...gridProps(tk)} />
          <XAxis dataKey="brand" {...axisProps(tk)} interval={0}
            tick={({ x, y: ty, payload }) => (
              <g>
                {hasLogo(payload.value) && <PlatformLogo name={payload.value} x={x - 8} y={ty + 6} size={16} />}
                <text x={x} y={ty + 30} textAnchor="middle" fontSize={11} fill={payload.value === 'ETtoday' ? tk.ink : tk.muted} fontWeight={payload.value === 'ETtoday' ? 600 : 400}>{payload.value}</text>
              </g>
            )} />
          <YAxis {...axisProps(tk)} axisLine={false} width={36} tickFormatter={(v) => `${v}%`} domain={[0, 'auto']} />
          <Tooltip cursor={{ fill: tk.grid, opacity: 0.5 }} content={<ChartTooltip valueFormatter={(v) => fmt.pct(v, 0)} nameFormatter={(n) => t(n)} />} />
          <Bar dataKey="use" name="weeklyUse" fill={tk['series-1']} radius={[3, 3, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            <LabelList dataKey="use" position="top" fontSize={11} fill={tk["ink-2"]} formatter={(v) => v} />
          </Bar>
          <Bar dataKey="trust" name="trust" fill={tk['neutral-1']} radius={[3, 3, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            <LabelList dataKey="trust" position="top" fontSize={11} fill={tk["ink-2"]} formatter={(v) => v} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

const CHANNELS = [['direct', 'owned-1'], ['app', 'owned-2'], ['search', 'series-2'], ['social', 'series-4']];

/** C2 — ETtoday traffic mix by year: owned channels (blues) against platform channels. */
export function C2TrafficMix() {
  const { t } = useI18n();
  const { data, errors, tokens: tk } = useDash();
  const mix = figs(data, 'traffic_share_pct', 'ETtoday');
  const rows = [...new Set(mix.map((f) => per(f.period)))].sort().map((year) => ({
    year, ...Object.fromEntries(CHANNELS.map(([c]) => [c, mix.find((f) => per(f.period) === year && f.detail === c)?.value ?? null])),
  }));
  return (
    <ChartCard
      id="C2" title={t('C2')} question={t('C2q')} source="figures.csv · EMI annual report (MOPS)" asOf={rows.at(-1)?.year} indicative unverified={anyUnverified(mix)}
      ids={mix.map((f) => f.figure_id)} note={t('c2Note')}
      error={errors.figures && 'figures.csv'} empty={!rows.length}
      legend={<>
        {CHANNELS.map(([c, tok]) => <LegendItem key={c} color={tk[tok]}>{t(`ch_${c}`)}{c === 'app' ? ` (${t('owned')})` : c === 'social' ? ` (${t('platformsCh')})` : ''}</LegendItem>)}
      </>}
      table={{ columns: [{ key: 'year', label: t('year') }, ...CHANNELS.map(([c]) => ({ key: c, label: t(`ch_${c}`), num: true, format: (v) => fmt.pct(v) }))], rows }}
    >
      <ResponsiveContainer>
        <BarChart data={rows} layout="vertical" margin={{ ...MARGIN, left: 8 }} barSize={30}>
          <XAxis type="number" domain={[0, 100]} {...axisProps(tk)} tickFormatter={(v) => `${v}%`} />
          <YAxis type="category" dataKey="year" {...axisProps(tk)} axisLine={false} width={44} />
          <Tooltip cursor={{ fill: tk.grid, opacity: 0.5 }} content={<ChartTooltip valueFormatter={(v) => fmt.pct(v)} nameFormatter={(n) => t(`ch_${n}`)} />} />
          {CHANNELS.map(([c, tok], i) => (
            <Bar key={c} dataKey={c} name={c} stackId="mix" fill={tk[tok]} isAnimationActive={false} radius={i === 0 ? [4, 0, 0, 4] : i === CHANNELS.length - 1 ? [0, 4, 4, 0] : 0} stroke={tk.surface} strokeWidth={1}>
              <LabelList dataKey={c} position="center" fontSize={11} fill={tk['on-ink']} formatter={(v) => (v >= 7 ? `${fmt.num(v)}%` : '')} />
            </Bar>
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** C3 — YouTube subscribers by outlet, monthly. */
export function C3YouTube() {
  const { t } = useI18n();
  const { data, errors, tokens: tk } = useDash();
  const subs = figs(data, 'youtube_subscribers');
  const outlets = ['ETtoday', 'TVBS', 'SETN', 'NOWnews'].filter((o) => subs.some((f) => f.subject === o));
  const rows = useMemo(() => {
    const m = new Map();
    for (const f of subs) {
      const k = per(f.period);
      if (!m.has(k)) m.set(k, { period: k });
      m.get(k)[f.subject] = f.value;
    }
    return [...m.values()].sort((a, b) => a.period.localeCompare(b.period));
  }, [subs]);
  const last = rows.at(-1);

  return (
    <ChartCard
      id="C3" title={t('C3')} question={t('C3q')} source="figures.csv · YouTube Data API v3" asOf={last?.period} unverified={anyUnverified(subs)}
      error={errors.figures && 'figures.csv'} empty={!rows.length} insufficient={rows.length === 1}
      legend={outlets.map((o) => <LegendItem key={o} color={tk[OUTLET_TOKEN[o]]} kind="line">{o}</LegendItem>)}
      table={{ columns: [{ key: 'period', label: t('date') }, ...outlets.map((o) => ({ key: o, label: o, num: true, format: (v) => fmt.int(v) }))], rows: [...rows].reverse() }}
    >
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ ...MARGIN, right: 96 }}>
          <CartesianGrid {...gridProps(tk)} />
          <XAxis dataKey="period" {...axisProps(tk)} minTickGap={40} />
          <YAxis {...axisProps(tk)} axisLine={false} width={44} tickFormatter={(v) => `${(v / 1e6).toFixed(1)}M`} />
          <Tooltip content={<ChartTooltip valueFormatter={(v) => fmt.millions(v)} />} />
          {outlets.map((o) => (
            <Line key={o} dataKey={o} name={o} type="monotone" dot={false} stroke={tk[OUTLET_TOKEN[o]]} strokeWidth={o === 'ETtoday' ? 2.5 : 1.75} isAnimationActive={false} />
          ))}
          <EndLabels last={last} keys={outlets} colorOf={(o) => tk[OUTLET_TOKEN[o]]} />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/**
 * Direct labels at the right end of each line, pushed apart vertically so close values (ETtoday and NOWnews)
 * do not print on top of each other. Positions come from the chart's own scales.
 */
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
