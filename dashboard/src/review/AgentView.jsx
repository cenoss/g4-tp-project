import { useMemo } from 'react';
import { CalendarClock } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { buildHash } from '../lib/route.js';
import { nextRun } from '../lib/pipeline.js';
import { AGENT_NAME_KEY, gateOfKind } from '../lib/roomNav.js';
import { useReview } from './context.js';
import { RunsPanel } from './slots.jsx';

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

  return (
    <div className="rm-full-pane flex flex-col">
      <div className="rm-section-pad !max-w-none border-b border-rule flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-h2 font-semibold"><span className="sr-only">{t('roomTitle')}: </span>{t(AGENT_NAME_KEY[agent])}</h1>
          <p className="text-meta text-ink-2">{t(`agentRole_${agent}`)}</p>
        </div>
        <dl className="rm-agent-facts">
          <dt>{t('agentReads')}</dt><dd>{t(`agentReads_${agent}`)}</dd>
          <dt>{t('agentWrites')}</dt><dd>{t(`agentWrites_${agent}`)}</dd>
          <dt>{t('agentSchedule')}</dt>
          <dd className="inline-flex items-center gap-1.5"><CalendarClock size={14} aria-hidden />{t(`agentWhen_${agent}`)}{when && ` · ${t('agentNextRun', { when, hour: `${String(next.hour).padStart(2, '0')}:00` })}`}</dd>
          <dt>{t('agentReviewedAt')}</dt>
          <dd>
            {agent === 'evidence-analyst'
              ? <a href={buildHash('review', 'h2')}>{t('roomH2')}</a>
              : <>
                <a href={buildHash('review', gateOfKind(kinds[0]))}>{t(gateOfKind(kinds[0]) === 'h3' ? 'roomH3' : 'roomH4')}</a>
                {kinds.map((k) => <span key={k}> · <a href={buildHash('review', gateOfKind(k), { kind: k })}>{t('agentDrafts', { n: waitingSignOff(k), what: t(`kindLong_${k}`) })}</a></span>)}
                {waiting > 0 && <span> · <a href={buildHash('review', gateOfKind(kinds[0]), { bucket: 'changes' })}>{t('agentChangesWaiting', { n: waiting })}</a></span>}
              </>}
          </dd>
        </dl>
        {r.mode !== 'local' && <p className="text-label text-muted">{t('agentRunsLocked')}</p>}
      </div>
      <RunsPanel items={items} titleOf={titleOf} agent={agent} embedded />
    </div>
  );
}
