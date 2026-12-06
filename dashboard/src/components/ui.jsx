import { Fragment, useState } from 'react';
import {
  AlertTriangle, ArrowLeftRight, BarChart3, CalendarRange, CircleDashed, CircleHelp, Handshake, Minus, ShieldCheck, Swords, Table2,
} from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { coverageText } from '../lib/coverage.js';
import { splitIds, useEvidence } from '../lib/evidence.js';
import { useReview } from '../review/context.js';

export const fmt = {
  num: (v, d = 1) => (v == null ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })),
  int: (v) => (v == null ? '—' : Number(v).toLocaleString('en-US')),
  pct: (v, d = 1) => (v == null ? '—' : `${fmt.num(v, d)}%`),
  signedPct: (v, d = 2) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt.num(Math.abs(v), d)}%`),
  millions: (v) => (v == null ? '—' : `${fmt.num(v / 1e6, 2)}M`),
};

/**
 * Standard visual frame. PRD §4.5: every visual shows its source and as-of date and is bilingual.
 * The table toggle is the accessible fallback for every chart.
 */
export function ChartCard({ id, title, question, source, asOf, indicative, contextOnly, unverified, ids, legend, note, table, error, empty, height = 280, controls, className = '', children }) {
  const { t, detail } = useI18n();
  const [view, setView] = useState('chart');

  let body;
  if (error) body = <div className="state" role="alert">{t('fileError', { file: error })}</div>;
  else if (empty) body = <div className="state">{t('noData')}</div>;
  else if (view === 'table' && table) body = <DataTable {...table} />;
  else body = height == null ? children : (
    <div className="chart-box" style={{ height }} role="img" aria-label={`${title}. ${question}`}>
      {children}
    </div>
  );

  return (
    <section className={`card ${className}`} aria-labelledby={`${id}-title`} id={id}>
      <header className="card-head">
        <span className="id-badge">{id}</span>
        <div className="card-head-text">
          <h3 id={`${id}-title`}>{title}</h3>
          <p className="q">{question}</p>
        </div>
        {controls}
        {table && !error && !empty && (
          <button className="icon-btn" type="button" onClick={() => setView(view === 'chart' ? 'table' : 'chart')} aria-pressed={view === 'table'}>
            {view === 'chart' ? <Table2 size={14} aria-hidden /> : <BarChart3 size={14} aria-hidden />}
            {view === 'chart' ? t('showTable') : t('showChart')}
          </button>
        )}
      </header>
      {legend && view === 'chart' && !error && !empty && <div className="legend">{legend}</div>}
      {body}
      {note && !error && !empty && <p className="card-note">{note}</p>}
      <CardFoot source={source} asOf={asOf} indicative={indicative} contextOnly={contextOnly} unverified={unverified} ids={ids} detailOnlyIds />
    </section>
  );
}

/** Summary-mode source line: data file names become plain names; external sources are kept. */
export function plainSource(source, t) {
  const parts = source.split(' · ').map((part) => {
    const file = part.match(/^([a-z_\d]+)\.(json|csv)$/);
    if (!file) return part;
    const key = `src_${file[1]}`;
    const name = t(key);
    return name === key ? part : name;
  });
  return [...new Set(parts)].join(' · ');
}

/** Source line, as-of date and SAMPLE / indicative tags shared by every card. Record IDs show in Detail mode only. */
export function CardFoot({ source, asOf, indicative, contextOnly, unverified, ids }) {
  const { t, detail } = useI18n();
  const { isSample } = useDash();
  return (
    <footer className="card-foot">
      {source && <span>{t('source')}: {detail ? source : plainSource(source, t)}</span>}
      {asOf && <span>{t('asOf')}: <span className="tnum">{asOf}</span></span>}
      {isSample && <span className="tag estimate">{t('sample')}</span>}
      {unverified && <Unverified />}
      {indicative && <span className="tag">{t('indicative')}</span>}
      {contextOnly && <span className="tag">{t('contextOnly')}</span>}
      <Ids ids={ids} className="foot-ids" />
    </footer>
  );
}

/** An evidence id that opens its record (event or figure) in the evidence panel. */
export function EvidenceId({ id }) {
  const { open } = useEvidence();
  const { t } = useI18n();
  // It can sit inside a link or a clickable card: the click is its own.
  return <button type="button" className="link-btn ev-id mono" title={t('openEvidence', { id })} onClick={(e) => { e.preventDefault(); e.stopPropagation(); open(id); }}>{id}</button>;
}

/** Text with every evidence id in it made clickable. */
export function LinkedText({ text }) {
  if (!text) return null;
  return splitIds(text).map((part, i) => (i % 2 ? <EvidenceId key={i} id={part} /> : part));
}

/** Verified record IDs behind a point, each clickable. Detail mode, or review mode (reviewers check the evidence in Summary too). */
export function Ids({ ids, max = 6, className = '' }) {
  const { t, detail } = useI18n();
  const review = useReview();
  const [all, setAll] = useState(false);
  if (!(detail || review.available) || !ids?.length) return null;
  const shown = all ? ids : ids.slice(0, max);
  return (
    <span className={`ids mono ${className}`}>
      {t('evidenceIds')}: {shown.map((id, i) => <Fragment key={id}>{i > 0 && ' · '}<EvidenceId id={id} /></Fragment>)}
      {ids.length > shown.length && <> <button type="button" className="link-btn ev-id mono" onClick={() => setAll(true)}>+{ids.length - shown.length}</button></>}
    </span>
  );
}

export function DataTable({ columns, rows, maxHeight }) {
  return (
    <div className="table-wrap" tabIndex={0} style={maxHeight ? { maxHeight } : undefined}>
      <table className="data">
        <thead>
          <tr>{columns.map((c) => <th key={c.key} className={c.num ? 'num' : ''} scope="col">{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {columns.map((c) => <td key={c.key} className={`${c.num ? 'num' : ''} ${c.wrap ? 'wrap' : ''}`}>{c.format ? c.format(r[c.key], r) : (r[c.key] ?? '—')}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function LegendItem({ color, kind = 'rect', children }) {
  const cls = { rect: 'key-rect', line: 'key-line', dot: 'key-dot', ring: 'key-ring' }[kind];
  return (
    <span className="legend-item">
      <span className={cls} style={kind === 'ring' ? { borderColor: color } : { background: color }} aria-hidden />
      {children}
    </span>
  );
}

/** Recharts tooltip content: value leads, name follows, keyed by a short line in the series color. */
export function ChartTooltip({ active, payload, label, labelFormatter, valueFormatter = (v) => fmt.num(v), nameFormatter = (n) => n }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="tooltip">
      {label != null && <div className="tooltip-title">{labelFormatter ? labelFormatter(label, payload) : label}</div>}
      {payload.filter((p) => p.value != null).map((p) => (
        <div className="tooltip-row" key={p.dataKey ?? p.name}>
          <span className="key-line" style={{ background: p.color ?? p.payload?.fill }} aria-hidden />
          <span className="v">{valueFormatter(p.value, p)}</span>
          <span className="n">{nameFormatter(p.name, p)}</span>
        </div>
      ))}
    </div>
  );
}

const VERDICT_ICON = { partner: Handshake, both: ArrowLeftRight, rival: Swords, low_priority: Minus, none: CircleHelp };

/** Verdict colour is always paired with an icon and a label. */
export function VerdictBadge({ verdict, size = 'md' }) {
  const { t } = useI18n();
  const v = verdict ?? 'none';
  const Icon = VERDICT_ICON[v] ?? CircleHelp;
  return (
    <span className={`verdict-badge ${v} ${size}`}>
      <Icon size={size === 'sm' ? 11 : 13} aria-hidden />
      {t(`v_${v}`)}
    </span>
  );
}

const LEVEL = { low: 1, moderate: 2, high: 3 };

/** A High / Moderate / Low rating with a three-step meter; Insufficient evidence is dashed and empty. */
export function Rating({ value, label }) {
  const { t } = useI18n();
  const n = LEVEL[value] ?? 0;
  const insufficient = value === 'insufficient_evidence';
  return (
    <span className={`rating ${insufficient ? 'insufficient' : ''}`}>
      {label && <span className="rating-label">{label}</span>}
      <span className="rating-bars" aria-hidden>{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>
      <span className="rating-value">{t(`r_${value ?? 'null'}`)}</span>
    </span>
  );
}

export function MonitorTag({ value }) {
  const { t } = useI18n();
  return <span className={`monitor-tag ${value ?? 'null'}`}>{t(`m_${value ?? 'null'}`)}</span>;
}

export function SignalTag({ value }) {
  const { t } = useI18n();
  return <span className={`signal-tag ${value}`}><span className="dot" aria-hidden />{t(`s_${value}`)}</span>;
}

/** A §5.3 response. `suggested` (dashed) marks one the rules propose but no weekly brief has chosen yet. */
export function ResponseChip({ value, suggested = false }) {
  const { t } = useI18n();
  return <span className={`response-chip ${value} ${suggested ? 'suggested' : ''}`} title={t(`respm_${value}`)}>{t(`resp_${value}`)}</span>;
}

export function PriorityChip({ value }) {
  const { t } = useI18n();
  return <span className={`priority-chip ${value}`}>{t(`p_${value}`)}</span>;
}

export function Alert({ children }) {
  return (
    <p className="alert-inline" role="alert"><AlertTriangle size={13} aria-hidden style={{ flex: 'none', marginTop: 2 }} />{children}</p>
  );
}

export function Disclaimer({ children }) {
  return (
    <p className="disclaimer"><ShieldCheck size={14} aria-hidden style={{ flex: 'none', marginTop: 2 }} />{children}</p>
  );
}

/** Shown wherever a record has no checked_by: nobody has checked it against its source yet. */
export function Unverified() {
  const { t } = useI18n();
  return <span className="tag estimate">{t('unverified')}</span>;
}

/** What the loaded data covers (PRD: events come in weekly batches). Not shown on the fictional sample. */
export function CoverageNote({ manifest }) {
  const { lang } = useI18n();
  const { isSample } = useDash();
  if (isSample) return null;
  return <p className="coverage-note"><CalendarRange size={14} aria-hidden />{coverageText(manifest?.coverage, lang)}</p>;
}

/** Ratings and cards the agent proposed that people have not reviewed yet (H3 for ratings, H4 for cards). */
export function DraftNote() {
  const { t } = useI18n();
  const { data } = useDash();
  const draft = [data.verdicts, data.outlets, data.recommendations, data.watch_briefs]
    .some((rows) => rows?.some((r) => r.status === 'draft'));
  return draft ? <p className="draft-note" role="note"><CircleDashed size={14} aria-hidden />{t('draftNote')}</p> : null;
}

export function FileError({ file }) {
  const { t } = useI18n();
  return <div className="state" role="alert">{t('fileError', { file })}</div>;
}
