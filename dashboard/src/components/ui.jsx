import { Fragment, useMemo, useState } from 'react';
import {
  ArrowDown, ArrowLeftRight, ArrowUp, ArrowUpDown, BarChart3, ChevronsUp, CircleHelp, Crosshair, Eye, Handshake, Minus, Swords, Table2, XCircle, Zap,
} from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { useDash } from '../lib/dash.js';
import { cx } from '../lib/cx.js';
import { splitIds } from '../lib/evidence.js';
import { setQuery, useRoute } from '../lib/route.js';
import { nextDir, parseSort, sortParam, sortRows } from '../lib/viz.js';
import { usePanels } from '../panels/context.js';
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
export function ChartCard({
  id, title, question, source, asOf, indicative, contextOnly, unverified, ids, legend, note, table, error, empty, insufficient, tall = false, controls, toolbar,
  titleAsQuestion = false, summary, takeaway, roleDesc, keys = false, coverage, credit, ignored = false, className = '', children, plot = true,
}) {
  const { t, detail } = useI18n();
  const route = useRoute();
  // Chart or table is part of the URL (`view=V3,C1` lists the charts showing their table), so a link reproduces the view.
  const views = (route.query.get('view') ?? '').split(',').filter(Boolean);
  const showTable = insufficient || views.includes(id);
  const toggleView = () => setQuery({ view: (showTable ? views.filter((v) => v !== id) : [...views, id]).join(',') || null });

  const live = !error && !empty;
  const describedBy = live ? `${id}-summary${keys ? ` ${id}-keys` : ''}` : undefined;
  let body;
  if (error) body = <FileError file={error} />;
  else if (empty) body = <State kind="empty">{t('noDataFor', { what: title })}</State>;
  else if (showTable && table) {
    body = (
      <>
        {insufficient && <State kind="insufficient" size="sm">{t('insufficientPeriods')}</State>}
        <DataTable {...table} label={title} chartId={id} />
      </>
    );
  } else {
    body = (
      <div
        role="group" aria-roledescription={roleDesc} aria-label={`${title}. ${question}`} aria-describedby={describedBy}
        className={plot ? cx('chart-frame', tall ? 'h-[320px]' : 'h-[280px]') : undefined}
      >
        {children}
      </div>
    );
  }

  return (
    <Card as="section" className={cx(empty && 'self-start', className)} aria-labelledby={`${id}-title`} id={id}>
      <header className="flex flex-wrap items-start gap-x-3 gap-y-2 mb-3">
        <Tag variant="id" className="mt-0.5">{id}</Tag>
        <div className="min-w-0 flex-1 basis-56 max-sm:basis-[calc(100%-3rem)]">
          <h3 id={`${id}-title`} className="text-card text-ink">{titleAsQuestion ? question : title}</h3>
          {!titleAsQuestion && <p className="desc text-meta text-muted mt-0.5">{question}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:basis-full min-w-0 max-w-full">
          {controls}
          {table && live && (
            <Button
              size="sm" aria-pressed={showTable} disabled={insufficient} title={insufficient ? t('insufficientPeriods') : undefined}
              onClick={toggleView}
            >
              {showTable && !insufficient ? <BarChart3 size={14} aria-hidden /> : <Table2 size={14} aria-hidden />}
              {showTable && !insufficient ? t('showChart') : t('showTable')}
            </Button>
          )}
        </div>
      </header>
      {ignored && live && <State kind="quiet" size="sm">{t('filtersIgnored')}</State>}
      {live && summary && <p id={`${id}-summary`} className={cx('text-meta text-ink-2 mb-2', !detail && 'sr-only')}>{summary}</p>}
      {live && keys && <span id={`${id}-keys`} className="sr-only">{t('chartKeysHint')}</span>}
      {live && !showTable && takeaway && <p className="chart-takeaway">{takeaway}</p>}
      {live && !showTable && toolbar && <div className="chart-toolbar">{toolbar}</div>}
      {legend && !showTable && live && <div className="legend">{legend}</div>}
      {body}
      {note && live && <p className="card-note">{note}</p>}
      {live && (credit || coverage) && <div className="chart-foot-note">{credit}{coverage}</div>}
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

/** Verified record IDs behind a point, each clickable. Detail mode, or `always` (the control room shows evidence ids in every mode). */
export function Ids({ ids, max = 6, className = '', always = false }) {
  const { t, detail } = useI18n();
  const [all, setAll] = useState(false);
  if (!(detail || always) || !ids?.length) return null;
  const shown = all ? ids : ids.slice(0, max);
  return (
    <span className={cx('ids', className)}>
      {t('evidenceIds')}: {shown.map((id, i) => <Fragment key={id}>{i > 0 && <span className="text-muted"> · </span>}<EvidenceId id={id} /></Fragment>)}
      {ids.length > shown.length && <> <button type="button" className="evidence-id" onClick={() => setAll(true)}>+{ids.length - shown.length}</button></>}
    </span>
  );
}

/**
 * 3.17 DataTable: a focusable, labelled region so keyboard users can scroll it. With a `chartId` every column header is a
 * sort button (default, then ascending, then descending, then default); the sort lives in the URL and reorders the table only.
 * A column with `ratingOrder` sorts by Insufficient evidence, Low, Moderate, High, and says it is not a score.
 */
export function DataTable({ columns, rows, label, zebra = false, chartId }) {
  const { t, lang } = useI18n();
  const route = useRoute();
  const [msg, setMsg] = useState('');
  const parsed = chartId ? parseSort(route.query.get('sort')) : null;
  const active = parsed && parsed.chart === chartId && columns.some((c) => c.key === parsed.key && !c.nosort) ? parsed : null;
  const col = active && columns.find((c) => c.key === active.key);
  const sorted = useMemo(() => sortRows(rows, col, active?.dir, lang === 'zh' ? 'zh-TW' : 'en'), [rows, col, active?.dir, lang]);
  const onSort = (c) => {
    const dir = nextDir(active?.key === c.key ? active.dir : null);
    setQuery({ sort: sortParam(chartId, c.key, dir) });
    setMsg(dir ? t('sortedBy', { col: c.label, dir: t(dir === 'asc' ? 'ascending' : 'descending') }) : t('sortedDefault'));
  };
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={label}>
      <table className={cx('data', zebra && 'zebra')}>
        <thead>
          <tr>
            {columns.map((c) => {
              const dir = active?.key === c.key ? active.dir : null;
              if (!chartId || c.nosort || typeof c.label !== 'string') return <th key={c.key} className={c.num ? 'num' : ''} scope="col">{c.label}</th>;
              const Icon = dir === 'asc' ? ArrowUp : dir === 'desc' ? ArrowDown : ArrowUpDown;
              return (
                <th key={c.key} className={cx('sortable', c.num && 'num')} scope="col" aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}>
                  <button type="button" onClick={() => onSort(c)} title={c.ratingOrder ? t('ratingOrderNote') : undefined} aria-label={`${t('sortBy', { col: c.label })}${c.ratingOrder ? `. ${t('ratingOrderNote')}` : ''}`}>
                    {c.label}<Icon size={12} aria-hidden />
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={i}>
              {columns.map((c) => <td key={c.key} className={cx(c.num && 'num', c.wrap && 'wrap')}>{c.format ? c.format(r[c.key], r) : (r[c.key] ?? '—')}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="sr-only" role="status" aria-live="polite">{msg}</div>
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

export const VERDICT_ICON = { partner: Handshake, both: ArrowLeftRight, rival: Swords, low_priority: Minus, none: CircleHelp };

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
  const showName = label && (!inline || showLabel);
  // The level is always written out: segments alone invite reading "2 of 3" as a score.
  return (
    <span className={cx('meter', `tone-${tone}`, insufficient && 'insufficient', inline && 'meter-inline')} title={label ? `${label}: ${text}` : undefined}>
      {showName && <span className={inline ? 'text-label text-muted' : 'meter-label'}>{label}</span>}
      <span className="meter-bars" aria-hidden>{insufficient ? <i className="wide" /> : [1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>
      <span className="meter-value">{label && !showName ? <span className="sr-only">{label}: </span> : null}{text}</span>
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
