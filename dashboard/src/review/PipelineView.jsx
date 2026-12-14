import { useMemo } from 'react';
import { ArrowRight, BookOpen, CircleCheck, CircleDashed, CircleDot, Globe, LoaderCircle, MinusCircle } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { buildHash } from '../lib/route.js';
import { pipelineSteps } from '../lib/pipeline.js';
import { AGENT_NAME_KEY, STEP_STAGE } from '../lib/roomNav.js';
import { useReview } from './context.js';
import { AGENT_ICON } from './labels.jsx';
import PageHead from './PageHead.jsx';

// Where each step is done, and who does it (PRD §5).
const STEP = {
  collect: { href: buildHash('review', 'evidence-analyst'), who: 'agent' },
  h2: { href: buildHash('review', 'h2'), who: 'h2' },
  rate: { href: buildHash('review', 'research-synthesist'), who: 'agent' },
  h3: { href: buildHash('review', 'h3'), who: 'team' },
  advise: { href: buildHash('review', 'business-strategist'), who: 'agent' },
  h4: { href: buildHash('review', 'h4'), who: 'team' },
  published: { href: buildHash('watch'), who: 'site' },
};
const ICON = { todo: CircleDot, running: LoaderCircle, clear: CircleCheck, idle: MinusCircle, unknown: CircleDashed };

/** The room's home: the week's seven steps, each with its count, its state and a link to the page where it is done. */
export default function PipelineView({ items, log, errors, data }) {
  const { t } = useI18n();
  const r = useReview();
  const { steps, current } = useMemo(() => pipelineSteps({
    items, rows: log.rows, errors, jobs: r.jobs, inboxCount: r.inboxCount, briefs: data.watch_briefs ?? [],
  }), [items, log.rows, errors, r.jobs, r.inboxCount, data.watch_briefs]);
  const now = steps.find((s) => s.id === current);

  const detail = (s) => {
    if (s.state === 'idle') return t('stepAgentNone');
    if (s.state === 'unknown') return t(s.id === 'published' ? 'stepNoBrief' : 'stepUnknown');
    if (s.state === 'running') return t('stepRunning');
    if (s.id === 'h2') return s.count ? t('stepH2Todo', { n: s.count }) : t('stepH2Clear');
    if (s.gate) return s.count ? t('stepGateTodo', { n: s.needs, changes: s.changes }) : t('stepGateClear');
    if (s.id === 'published') return t(s.state === 'clear' ? 'stepPublishedClear' : 'stepPublishedTodo', { week: s.week });
    return s.count ? t('stepAgentTodo', { n: s.count }) : s.last ? t(`stepLast_${s.last.status}`, { when: (s.last.finished ?? s.last.started ?? '').slice(0, 10) }) : t('stepAgentNone');
  };

  const mark = (s) => {
    if (s.agent) { const Icon = AGENT_ICON[s.agent]; return <span className="rm-persona-sm" aria-hidden><Icon size={15} /></span>; }
    if (s.gate) return <span className={`rm-gmark${s.state === 'todo' ? ' is-todo' : s.state === 'clear' ? ' is-clear' : ''}`} aria-hidden>{s.gate.toUpperCase()}</span>;
    return <span className="rm-rail-ico" aria-hidden><Globe size={15} /></span>;
  };

  return (
    <div className="rm-page rm-scroll">
      <PageHead eyebrow={t('roomEyebrowWeek')} title={t('roomOverview')} lead={t('pipelineLead')} />
      <div className="rm-week">
        <a className="rm-guide-callout" href={buildHash('review', 'guide')}>
          <BookOpen size={18} aria-hidden /><span className="flex-1">{t('guideCallout')}</span><span className="rm-guide-callout-go">{t('roomGuide')}<ArrowRight size={14} aria-hidden /></span>
        </a>
        {now && (
          <a className={`rm-next${now.state === 'running' ? ' is-running' : ''}`} href={STEP[now.id].href}>
            <span className="rm-next-n tnum" aria-hidden>{steps.indexOf(now) + 1}</span>
            <span className="flex flex-col gap-0.5 min-w-0">
              <span className="text-label text-muted">{t('pipelineNext')}</span>
              <span className="rm-next-title">{t(`step_${now.id}`)}</span>
              <span className="rm-next-detail text-meta">{detail(now)}</span>
            </span>
            <span className="btn btn-primary btn-sm" aria-hidden>{t('pipelineOpen')}<ArrowRight size={14} /></span>
          </a>
        )}
        <ol className="rm-pipeline" aria-label={t('pipelineLabel')}>
          {steps.map((s, i) => {
            const Icon = ICON[s.state];
            return (
              <li key={s.id} className={`rm-step rm-step-${s.state}`} data-stage={STEP_STAGE[s.id]}>
                <a href={STEP[s.id].href} className="rm-step-link" aria-current={s.id === current ? 'step' : undefined}>
                  <span className="rm-step-head">
                    <span className="rm-step-n tnum">{i + 1}</span>
                    {mark(s)}
                    <span className="rm-step-state"><Icon size={13} className={s.state === 'running' ? 'rm-spin' : undefined} aria-hidden />{t(`stepState_${s.state}`)}</span>
                  </span>
                  <span className="rm-step-title">{t(`step_${s.id}`)}</span>
                  <span className="rm-step-who">
                    {s.agent ? t(AGENT_NAME_KEY[s.agent]) : t(`stepWho_${STEP[s.id].who}`)}{s.agent && ` · ${t(`agentWhen_${s.agent}`)}`}
                  </span>
                  <span className="rm-step-detail text-meta">{detail(s)}</span>
                </a>
              </li>
            );
          })}
        </ol>
        <p className="text-label text-ink-2">
          {t('pipelineMore')} <a href={buildHash('review', 'queue')}>{t('roomAllSignoffs')}</a> · <a href={buildHash('review', 'runs')}>{t('roomAllRuns')}</a> · <a href={buildHash('review', 'history')}>{t('roomHistory')}</a>
        </p>
      </div>
    </div>
  );
}
