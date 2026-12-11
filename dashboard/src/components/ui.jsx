import { Fragment, useState } from 'react';
import {
  ArrowDown, ArrowLeftRight, BarChart3, ChevronsUp, CircleHelp, Crosshair, Eye, Handshake, Minus, Swords, Table2, XCircle, Zap,
} from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { cx } from '../lib/cx.js';
import { splitIds } from '../lib/evidence.js';
import { usePanels } from '../panels/context.js';
import { useReview } from '../review/context.js';
import { Button, Card, State, Tag } from './primitives.jsx';
import { EvidencePreview, usePreview } from './Preview.jsx';

export { Alert, Button, Callout, Card, Disclaimer, Disclosure, FilterChip, Header, Heading, Notice, Segmented, State, Tag, ToggleButton } from './primitives.jsx';

export const fmt = {
  num: (v, d = 1) => (v == null ? '—' : Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })),
  int: (v) => (v == null ? '—' : Number(v).toLocaleString('en-US')),
  pct: (v, d = 1) => (v == null ? '—' : `${fmt.num(v, d)}%`),
  signedPct: (v, d = 2) => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : '±'}${fmt.num(Math.abs(v), d)}%`),
  millions: (v) => (v == null ? '—' : `${fmt.num(v / 1e6, 2)}M`),
};

/** A figure's value in its own unit (percent, rating or count). */
export const figureValue = (f) => (f.unit === 'pct' ? fmt.pct(f.value, 0) : f.unit === 'rating' ? fmt.num(f.value, 1) : fmt.int(f.value));

/**
 * Standard visual frame (ChartFrame). PRD §4.5: every visual shows its source and as-of date and is bilingual.
 * The table toggle is the accessible fallback for every chart. `titleAsQuestion` shows the question as the heading
 * when the title would repeat its section's title; `insufficient` (fewer than two periods) shows the table only.
 */
export function ChartCard({ id, title, question, source, asOf, indicative, contextOnly, unverified, ids, legend, note, table, error, empty, insufficient, tall = false, controls, titleAsQuestion = false, className = '', children, plot = true }) {
  const { t } = useI18n();
  const { reload } = useDash();
  const [view, setView] = useState('chart');
  const showTable = insufficient || view === 'table';

  let body;
  if (error) body = <FileError file={error} />;
  else if (empty) body = <State kind="empty">{t('noDataFor', { what: title })}</State>;
  else if (showTable && table) {
    body = (
      <>
        {insufficient && <State kind="insufficient" size="sm">{t('insufficientPeriods')}</State>}
        <DataTable {...table} label={title} />
      </>
    );
  } else body = plot ? <div className={cx('chart-frame', tall ? 'h-[320px]' : 'h-[280px]')} role="group" aria-label={`${title}. ${question}`}>{children}</div> : children;

  const live = !error && !empty;
  return (
    <Card as="section" className={cx(empty && 'self-start', className)} aria-labelledby={`${id}-title`} id={id}>
      <header className="flex flex-wrap items-start gap-x-3 gap-y-2 mb-3">
        <Tag variant="id" className="mt-0.5">{id}</Tag>
        <div className="min-w-0 flex-1">
          <h3 id={`${id}-title`} className="text-card text-ink">{titleAsQuestion ? question : title}</h3>
          {!titleAsQuestion && <p className="desc text-meta text-muted mt-0.5">{question}</p>}
        </div>
        {controls}
        {table && live && (
          <Button
            size="sm" aria-pressed={showTable} disabled={insufficient} title={insufficient ? t('insufficientPeriods') : undefined}
            onClick={() => setView(view === 'chart' ? 'table' : 'chart')}
          >
            {showTable && !insufficient ? <BarChart3 size={14} aria-hidden /> : <Table2 size={14} aria-hidden />}
            {showTable && !insufficient ? t('showChart') : t('showTable')}
          </Button>
        )}
      </header>
      {legend && !showTable && live && <div className="legend">{legend}</div>}
      {body}
      {note && live && <p className="card-note">{note}</p>}
      <CardFoot source={source} asOf={asOf} indicative={indicative} contextOnly={contextOnly} unverified={unverified} ids={ids} />
    </Card>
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
      {isSample && <Tag variant="warn">{t('sample')}</Tag>}
      {unverified && <Unverified />}
      {indicative && <Tag>{t('indicative')}</Tag>}
      {contextOnly && <Tag>{t('contextOnly')}</Tag>}
      <Ids ids={ids} className="ms-auto" />
    </footer>
  );
}

/** An evidence id that opens its record (event or figure) in the evidence panel. */
export function EvidenceId({ id }) {
  const { open } = usePanels();
  const { t } = useI18n();
  const preview = usePreview(<EvidencePreview id={id} />, t('previewLabel'));
  // It can sit inside a link or a clickable card: the click is its own. Hovering (or i) previews the record.
  return (
    <>
      <button type="button" className="evidence-id" aria-label={t('openEvidence', { id })} {...preview.props({ onClick: (e) => { e.preventDefault(); e.stopPropagation(); open('evidence', id); } })}>{id}</button>
      {preview.card}
    </>
  );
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
    <span className={cx('ids', className)}>
      {t('evidenceIds')}: {shown.map((id, i) => <Fragment key={id}>{i > 0 && <span className="text-muted"> · </span>}<EvidenceId id={id} /></Fragment>)}
      {ids.length > shown.length && <> <button type="button" className="evidence-id" onClick={() => setAll(true)}>+{ids.length - shown.length}</button></>}
    </span>
  );
}

/** 3.17 DataTable: a focusable, labelled region so keyboard users can scroll it. */
export function DataTable({ columns, rows, label, zebra = false }) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={label}>
      <table className={cx('data', zebra && 'zebra')}>
        <thead>
          <tr>{columns.map((c) => <th key={c.key} className={c.num ? 'num' : ''} scope="col">{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {columns.map((c) => <td key={c.key} className={cx(c.num && 'num', c.wrap && 'wrap')}>{c.format ? c.format(r[c.key], r) : (r[c.key] ?? '—')}</td>)}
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
    <span className={cx('verdict-badge', v, size === 'sm' && 'sm', size === 'lg' && 'lg')}>
      <Icon size={size === 'sm' ? 12 : size === 'lg' ? 14 : 13} aria-hidden />
      {t(`v_${v}`)}
    </span>
  );
}

const LEVEL = { low: 1, moderate: 2, high: 3 };

/**
 * 3.16 Meter: a High / Moderate / Low rating with a three-step track; Insufficient evidence is dashed and empty.
 * `tone` is partner | rival | neutral and says what the ink means; `inline` is the label-less 16 px variant.
 */
export function Rating({ value, label, tone = 'neutral', inline = false, showLabel = false }) {
  const { t } = useI18n();
  const n = LEVEL[value] ?? 0;
  const insufficient = value === 'insufficient_evidence';
  const text = t(`r_${value ?? 'null'}`);
  return (
    <span className={cx('meter', `tone-${tone}`, insufficient && 'insufficient', inline && 'inline')} title={label ? `${label}: ${text}` : undefined}>
      {label && (!inline || showLabel) && <span className={inline ? 'text-label text-muted' : 'meter-label'}>{label}</span>}
      <span className="meter-bars" aria-hidden>{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>
      <span className={inline ? 'sr-only' : 'meter-value'}>{inline && label ? `${label}: ` : ''}{text}</span>
    </span>
  );
}

export function MonitorTag({ value }) {
  const { t } = useI18n();
  if (value == null) return <Tag variant="draft">{t('m_null')}</Tag>;
  return <Tag className={value === 'priority' ? 'monitor-tag priority' : undefined}>{t(`m_${value}`)}</Tag>;
}

/** 3.8 SignalLabel: a dot in the signal colour and a label, no box. */
export function SignalLabel({ value }) {
  const { t } = useI18n();
  return <span className={cx('signal-label', `sig-${value}`)}><span className="sig-dot" aria-hidden />{t(`s_${value}`)}</span>;
}
export const SignalTag = SignalLabel;

const RESPONSE_ICON = { respond_fast: Zap, respond_selectively: Crosshair, cooperate_adapt: Handshake, monitor: Eye };

/** A §5.3 response. `suggested` (dashed) marks one the rules propose but no weekly brief has chosen yet. */
export function ResponseChip({ value, suggested = false }) {
  const { t } = useI18n();
  const Icon = RESPONSE_ICON[value];
  return (
    <span className={cx('response-chip', value, suggested && 'suggested')} title={suggested ? t('suggestedNotAssessed') : t(`respm_${value}`)}>
      {Icon && <Icon size={12} aria-hidden />}{t(`resp_${value}`)}
    </span>
  );
}

export function PriorityChip({ value }) {
  const { t } = useI18n();
  if (value === 'do_first') return <Tag variant="strong"><ChevronsUp size={12} aria-hidden />{t('p_do_first')}</Tag>;
  if (value === 'strategic_bet') return <Tag variant="strong">{t('p_strategic_bet')}</Tag>;
  if (value === 'deprioritise') return <Tag className="text-muted"><ArrowDown size={12} aria-hidden />{t('p_deprioritise')}</Tag>;
  return <Tag>{t(`p_${value}`)}</Tag>;
}

/** Shown wherever a record has no checked_by: nobody has checked it against its source yet. */
export function Unverified() {
  const { t } = useI18n();
  return <Tag variant="warn">{t('unverified')}</Tag>;
}

/** Marks one item that people have not reviewed yet (H3 for ratings, H4 for cards, briefs and the headline). Approved items carry no tag. */
export function DraftTag({ status, block = false }) {
  const { t } = useI18n();
  if (status !== 'draft') return null;
  const tag = <Tag variant="draft">{t('draftTag')}</Tag>;
  return block ? <div>{tag}</div> : tag; // `block`: on a line of its own, not stretched like a paragraph
}

export function RejectedTag({ record }) {
  const { t } = useI18n();
  return <Tag variant="danger"><XCircle size={12} aria-hidden />{t('rejectedShort')}{record.rejected_reason ? `: ${record.rejected_reason}` : ''}</Tag>;
}

export function FileError({ file }) {
  const { t, lang } = useI18n();
  const { reload, attemptedAt } = useDash();
  const time = attemptedAt ? new Date(attemptedAt).toLocaleTimeString(lang === 'zh' ? 'zh-TW' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : null;
  return <State kind="error" action={reload && <Button size="sm" onClick={reload}>{t('retry')}</Button>}>{t('fileError', { file })}{time ? ` ${t('lastTried', { time })}` : ''}</State>;
}
