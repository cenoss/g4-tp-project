import { BarChart3, Building2, ClipboardList, Compass, FileText, Newspaper, Scale, ScanSearch } from 'lucide-react';
import { stageOfKind } from '../lib/roomNav.js';
import { PlatformLogo, hasLogo } from '../components/PlatformLogo.jsx';
import { FULL_REVIEW } from '../lib/queue.js';

// Small pieces shared by the room's views: item titles, kind labels, sign-off pips, Taipei times.

/** One icon per agent persona, the same in the room's menu, its pages and This week. */
export const AGENT_ICON = { 'evidence-analyst': ScanSearch, 'research-synthesist': Scale, 'business-strategist': Compass };

/** One icon per item kind, so kinds that share a gate's colour still read apart. */
const KIND_ICON = { move: Newspaper, event: Newspaper, figure: BarChart3, verdict: Scale, outlet: Building2, rec: ClipboardList, brief: FileText };

/** The kind chip: the item's gate colour (room.css .rm-kind), its kind icon and its name. */
export function KindTag({ kind, label }) {
  const Icon = KIND_ICON[kind] ?? FileText;
  return <span className="rm-kind" data-stage={stageOfKind(kind)}><Icon size={12} aria-hidden />{label}</span>;
}

/** Plain-text title of an item in the UI language (also used in accessible names and announcements). */
export function itemTitle(item, { t, pick, actor }) {
  const r = item.record;
  if (item.kind === 'verdict') return actor(r.platform);
  if (item.kind === 'outlet') return actor(r.outlet);
  if (item.kind === 'rec') return `${r.rec_id} · ${pick(r, 'action') ?? ''}`;
  return t('roomWeek', { week: r.week });
}

/** Short name for announcements and job lines: "REC-004", "Week 2026-W48", "Google". */
export function shortTitle(item, { t, actor }) {
  const r = item.record;
  if (item.kind === 'rec') return r.rec_id;
  if (item.kind === 'brief') return t('roomWeek', { week: r.week });
  return actor(r.platform ?? r.outlet);
}

/** Title with the platform/outlet logo, for rows and the inspector heading. */
export function ItemTitle({ item, i18n, size = 14 }) {
  const r = item.record;
  const name = r.platform ?? r.outlet;
  if ((item.kind === 'verdict' || item.kind === 'outlet') && hasLogo(name)) {
    return <span className="rm-title-logo"><PlatformLogo name={name} size={size} />{itemTitle(item, i18n)}</span>;
  }
  if (item.kind === 'rec') return <><span className="font-mono">{r.rec_id}</span> {i18n.pick(r, 'action')}</>;
  return itemTitle(item, i18n);
}

/** Item id → title, for ids in logs and job lists (falls back to the raw id). */
export function titleForId(id, items, i18n, { short = false } = {}) {
  const item = items?.find((i) => i.id === id);
  return item ? (short ? shortTitle(item, i18n) : itemTitle(item, i18n)) : id;
}

export const signedText = (item, t) => (item.approvals.length
  ? t('pipsSigned', { n: item.approvals.length, need: FULL_REVIEW, names: item.approvals.join(', ') })
  : t('pipsNone', { need: FULL_REVIEW }));

/** Two slots for the two-member rule; signed slots show the signer's initial. Always paired with text. */
export function Pips({ approvals }) {
  const slots = Array.from({ length: FULL_REVIEW }, (_, i) => approvals[i] ?? null);
  return (
    <span className="rm-pips" aria-hidden>
      {slots.map((name, i) => <i key={i} className={name ? 'on' : ''}>{name ? name[0] : ''}</i>)}
    </span>
  );
}

const TZ = 'Asia/Taipei';
/** "2026-12-06 22:17" in Taipei time, matching the site's taipeiToday dates. */
export function taipeiTime(iso, { seconds = false } = {}) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}${seconds ? `:${parts.second}` : ''}`;
}
export const taipeiDay = (iso) => taipeiTime(iso).slice(0, 10);
export const clockTime = (ms) => (ms ? taipeiTime(new Date(ms).toISOString(), { seconds: true }).slice(11) : '—');

/** "04:12" from seconds. */
export const mmss = (sec) => `${String(Math.floor(Math.max(0, sec) / 60)).padStart(2, '0')}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;
export const JOB_LIMIT_S = 20 * 60;
export const JOB_WARN_S = 15 * 60;
/** The elapsed meter turns warn after 15:00 of the runner's 20-minute timeout. */
export const elapsedTone = (sec) => (sec >= JOB_WARN_S ? 'warn' : 'normal');
