import { useMemo } from 'react';
import { BookOpen, CalendarClock, PenLine, ShieldCheck } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { buildHash } from '../lib/route.js';
import { nextRun } from '../lib/pipeline.js';
import { AGENT_NAME_KEY, ROOM_TABS, gateOfKind } from '../lib/roomNav.js';
import { useReview } from './context.js';
import { RunsPanel } from './slots.jsx';
import { AGENT_ICON } from './labels.jsx';
import PageHead from './PageHead.jsx';

const KINDS = { 'research-synthesist': ['verdict', 'outlet'], 'business-strategist': ['rec', 'brief'] };

/** One agent's page: what it does and when it runs, the items it drafted that wait at a gate, then its runs. */
export default function AgentView({ agent, items, titleOf }) {
  const { t, lang } = useI18n();
  const r = useReview();
  const next = nextRun(agent);
  const when = next && new Date(`${next.date}T00:00:00Z`).toLocaleDateString(lang === 'zh' ? 'zh-TW' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const mine = useMemo(() => items.filter((i) => i.owner === agent), [items, agent]);
  const kinds = KINDS[agent] ?? [];
  const waitingSignOff = (k) => mine.filter((i) => i.kind === k && (i.bucket === 'first' || i.bucket === 'second')).length;
  const waiting = mine.filter((i) => i.bucket === 'changes').length;

  const Icon = AGENT_ICON[agent];
  const step = ROOM_TABS.find((x) => x.id === agent)?.step;
  const gate = kinds.length ? gateOfKind(kinds[0]) : 'h2';
  const fact = (FIcon, label, body) => (
    <div className="rm-fact"><dt><FIcon size={14} aria-hidden />{label}</dt><dd>{body}</dd></div>
  );
  const badge = (n) => <span className={`rm-badge tnum${n ? ' is-attn' : ' is-zero'}`}>{n}</span>;

  return (
    <div className="rm-page rm-scroll">
      <PageHead icon={<span className="rm-persona"><Icon size={20} /></span>} eyebrow={t('roomEyebrowAgent', { n: step })}
        title={t(AGENT_NAME_KEY[agent])} lead={t(`agentRole_${agent}`)} />
      <div className="rm-agent-body">
        <dl className="rm-facts">
          {fact(BookOpen, t('agentReads'), t(`agentReads_${agent}`))}
          {fact(PenLine, t('agentWrites'), t(`agentWrites_${agent}`))}
          {fact(CalendarClock, t('agentSchedule'), <><span>{t(`agentWhen_${agent}`)}</span>{when && <span className="text-ink-2">{t('agentNextRun', { when, hour: `${String(next.hour).padStart(2, '0')}:00` })}</span>}</>)}
          {fact(ShieldCheck, t('agentReviewedAt'), <>
            <a href={buildHash('review', gate)}>{t(gate === 'h2' ? 'roomH2' : gate === 'h3' ? 'roomH3' : 'roomH4')} →</a>
            {kinds.map((k) => <a key={k} className="rm-fact-row" href={buildHash('review', gate, { kind: k })}><span>{t('kindLong_' + k)}</span>{badge(waitingSignOff(k))}</a>)}
            {waiting > 0 && <a className="rm-fact-row" href={buildHash('review', gate, { bucket: 'changes' })}><span>{t('agentChangesWaiting', { n: waiting })}</span></a>}
          </>)}
        </dl>
        {r.mode !== 'local' && <p className="text-label text-muted">{t('agentRunsLocked')}</p>}
        <RunsPanel items={items} titleOf={titleOf} agent={agent} embedded />
      </div>
    </div>
  );
}
