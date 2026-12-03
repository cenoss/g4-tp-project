import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { ChartCard, ChartTooltip, LegendItem, fmt } from '../components/ui.jsx';
import { MARGIN, OUTLET_TOKEN, axisProps, gridProps } from './common.js';

const per = (s) => String(s);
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
      id="C1" title={t('C1')} question={t('C1q')} source="figures.csv · Reuters Institute DNR" asOf={y} indicative
      error={errors.figures && 'figures.csv'} empty={!rows.length}
      controls={years.length > 1 && (
        <label className="filter"><span className="filter-label">{t('year')}</span>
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
        <BarChart data={rows} margin={{ ...MARGIN, top: 18 }} barGap={2}>
          <CartesianGrid {...gridProps(tk)} />
          <XAxis dataKey="brand" {...axisProps(tk)} interval={0}
            tick={({ x, y: ty, payload }) => (
              <text x={x} y={ty + 12} textAnchor="middle" fontSize={11} fill={payload.value === 'ETtoday' ? tk.ink : tk.muted} fontWeight={payload.value === 'ETtoday' ? 600 : 400}>{payload.value}</text>
            )} />
          <YAxis {...axisProps(tk)} axisLine={false} width={36} tickFormatter={(v) => `${v}%`} domain={[0, 'auto']} />
          <Tooltip cursor={{ fill: tk.grid, opacity: 0.5 }} content={<ChartTooltip valueFormatter={(v) => fmt.pct(v, 0)} nameFormatter={(n) => t(n)} />} />
          <Bar dataKey="use" name="weeklyUse" fill={tk['series-1']} radius={[3, 3, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            <LabelList dataKey="use" position="top" fontSize={10.5} fill={tk['ink-2']} formatter={(v) => v} />
          </Bar>
          <Bar dataKey="trust" name="trust" fill={tk['neutral-1']} radius={[3, 3, 0, 0]} maxBarSize={22} isAnimationActive={false}>
            <LabelList dataKey="trust" position="top" fontSize={10.5} fill={tk['ink-2']} formatter={(v) => v} />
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
      id="C2" title={t('C2')} question={t('C2q')} source="figures.csv · EMI annual report (MOPS)" asOf={rows.at(-1)?.year} indicative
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
              <LabelList dataKey={c} position="center" fontSize={11} fill={c === 'app' ? tk.surface : '#ffffff'} formatter={(v) => (v >= 7 ? `${fmt.num(v)}%` : '')} />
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
      id="C3" title={t('C3')} question={t('C3q')} source="figures.csv · YouTube Data API v3" asOf={last?.period}
      error={errors.figures && 'figures.csv'} empty={!rows.length}
      legend={outlets.map((o) => <LegendItem key={o} color={tk[OUTLET_TOKEN[o]]} kind="line">{o}</LegendItem>)}
      table={{ columns: [{ key: 'period', label: t('date') }, ...outlets.map((o) => ({ key: o, label: o, num: true, format: (v) => fmt.int(v) }))], rows: [...rows].reverse() }}
    >
      <ResponsiveContainer>
        <LineChart data={rows} margin={{ ...MARGIN, right: 64 }}>
          <CartesianGrid {...gridProps(tk)} />
          <XAxis dataKey="period" {...axisProps(tk)} minTickGap={40} />
          <YAxis {...axisProps(tk)} axisLine={false} width={44} tickFormatter={(v) => `${(v / 1e6).toFixed(1)}M`} />
          <Tooltip content={<ChartTooltip valueFormatter={(v) => fmt.millions(v)} />} />
          {outlets.map((o) => (
            <Line key={o} dataKey={o} name={o} type="monotone" dot={false} stroke={tk[OUTLET_TOKEN[o]]} strokeWidth={o === 'ETtoday' ? 2.5 : 1.75} isAnimationActive={false}>
              <LabelList dataKey={o} content={({ x, y, index }) => (index === rows.length - 1
                ? <text x={x + 6} y={y + 4} fontSize={11} fill={tk[OUTLET_TOKEN[o]]} fontWeight={600}>{o}</text> : null)} />
            </Line>
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

/** C4 — EMI daily close. Parent-company context only. */
export function C4EmiPrice() {
  const { t } = useI18n();
  const { data, errors, tokens: tk } = useDash();
  const [range, setRange] = useState('r1y');
  const stock = data.emi_stock_daily ?? [];
  const lastDate = stock.at(-1)?.date;
  const from = range === 'r1y' && lastDate ? new Date(Date.parse(lastDate) - 365 * 864e5).toISOString().slice(0, 10) : '';
  const rows = stock.filter((r) => r.date >= from);

  return (
    <ChartCard
      id="C4" title={t('C4')} question={t('C4q')} source="emi_stock_daily.csv · TWSE" asOf={lastDate} contextOnly
      error={errors.emi_stock_daily && 'emi_stock_daily.csv'} empty={!rows.length}
      controls={(
        <div className="segmented" role="group" aria-label={t('range')}>
          <button type="button" aria-pressed={range === 'r1y'} onClick={() => setRange('r1y')}>{t('r1y')}</button>
          <button type="button" aria-pressed={range === 'all'} onClick={() => setRange('all')}>{t('rAll')}</button>
        </div>
      )}
      table={{ columns: [
        { key: 'date', label: t('date') },
        { key: 'close', label: t('close'), num: true, format: (v) => fmt.num(v, 2) },
        { key: 'change_pct', label: t('changePct'), num: true, format: (v) => fmt.signedPct(v) },
      ], rows: [...rows].reverse() }}
    >
      <ResponsiveContainer>
        <LineChart data={rows} margin={MARGIN}>
          <CartesianGrid {...gridProps(tk)} />
          <XAxis dataKey="date" {...axisProps(tk)} minTickGap={48} tickFormatter={(d) => d.slice(0, 7)} />
          <YAxis {...axisProps(tk)} axisLine={false} width={40} domain={['auto', 'auto']} tickFormatter={(v) => v.toFixed(0)} />
          <Tooltip content={<ChartTooltip valueFormatter={(v) => `NT$${fmt.num(v, 2)}`} nameFormatter={() => t('close')} />} />
          <Line dataKey="close" name="close" type="linear" dot={false} stroke={tk['series-1']} strokeWidth={1.75} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
