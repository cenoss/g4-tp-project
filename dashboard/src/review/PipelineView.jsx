import { useMemo } from 'react';
import { ArrowRight, CircleCheck, CircleDashed, CircleDot, LoaderCircle } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { buildHash } from '../lib/route.js';
import { pipelineSteps } from '../lib/pipeline.js';
import { AGENT_NAME_KEY } from '../lib/roomNav.js';
import { useReview } from './context.js';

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
const ICON = { todo: CircleDot, running: LoaderCircle, clear: CircleCheck, unknown: CircleDashed };

/** The room's home: the week's seven steps, each with its count, its state and a link to the page where it is done. */
export default function PipelineView({ items, log, errors, data }) {
  const { t } = useI18n();
  const r = useReview();
  const { steps, current } = useMemo(() => pipelineSteps({
    items, rows: log.rows, errors, jobs: r.jobs, inboxCount: r.inboxCount, briefs: data.watch_briefs ?? [],
  }), [items, log.rows, errors, r.jobs, r.inboxCount, data.watch_briefs]);
  const now = steps.find((s) => s.id === current);

  const detail = (s) => {
    if (s.state === 'unknown') return t(s.id === 'published' ? 'stepNoBrief' : 'stepUnknown');
    if (s.state === 'running') return t('stepRunning');
    if (s.id === 'h2') return s.count ? t('stepH2Todo', { n: s.count }) : t('stepH2Clear');
    if (s.gate) return s.count ? t('stepGateTodo', { n: s.needs, changes: s.changes }) : t('stepGateClear');
    if (s.id === 'published') return t(s.state === 'clear' ? 'stepPublishedClear' : 'stepPublishedTodo', { week: s.week });
    return s.count ? t('stepAgentTodo', { n: s.count }) : s.last ? t(`stepLast_${s.last.status}`, { when: (s.last.finished ?? s.last.started ?? '').slice(0, 10) }) : t('stepAgentNone');
  };

  return (
    <div className="rm-section-pad !max-w-none flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-h2 font-semibold"><span className="sr-only">{t('roomTitle')}: </span>{t('roomOverview')}</h1>
        <p className="text-meta text-ink-2">{t('pipelineLead')}</p>
      </div>
      {now && (
        <a className="rm-next" href={STEP[now.id].href}>
          <span className="text-label text-ink-2">{t('pipelineNext')}</span>
          <span className="font-semibold">{t(`step_${now.id}`)} · {detail(now)}</span>
          <ArrowRight size={16} aria-hidden />
        </a>
      )}
      <ol className="rm-pipeline" aria-label={t('pipelineLabel')}>
        {steps.map((s, i) => {
          const Icon = ICON[s.state];
          return (
            <li key={s.id} className={`rm-step rm-step-${s.state}`} aria-current={s.id === current ? 'step' : undefined}>
              <a href={STEP[s.id].href} className="rm-step-link">
                <span className="rm-step-head">
                  <span className="rm-step-n tnum" aria-hidden>{i + 1}</span>
                  <Icon size={15} className={s.state === 'running' ? 'rm-spin' : undefined} aria-hidden />
                  <span className="sr-only">{t(`stepState_${s.state}`)}:</span>
                </span>
                <span className="rm-step-title">{t(`step_${s.id}`)}</span>
                <span className="text-label text-ink-2">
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
  );
}
