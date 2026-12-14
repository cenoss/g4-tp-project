import { ArrowRight, Check, LoaderCircle, RotateCcw, X } from 'lucide-react';
import { useI18n } from '../lib/i18n.jsx';
import { buildHash } from '../lib/route.js';
import PageHead from './PageHead.jsx';
import { KindTag } from './labels.jsx';
import { GUIDE } from './guideContent.js';

const STAGE_MARK = { week: '★', agent: 'AI', h2: 'H2', h3: 'H3', h4: 'H4', record: '⏱' };
const STATE_ICON = { running: LoaderCircle, changes: RotateCcw, rejected: X, approved: Check };

/**
 * The control room's step-by-step guide (#/review/guide): how to enter, how to read the colours (drawn with the
 * room's own marks, so the key always matches the screen), the weekly flow one step at a time with a link to each
 * page, reviewing one item, keys, and what to do when something is wrong.
 */
export default function GuideView() {
  const { t, lang } = useI18n();
  const g = GUIDE[lang] ?? GUIDE.en;
  return (
    <div className="rm-page rm-scroll">
      <PageHead eyebrow={t('roomGuide')} title={g.title} lead={g.lead} />
      <div className="rm-guide">
        <section className="rm-guide-card" aria-labelledby="g-start">
          <h2 id="g-start">{g.startTitle}</h2>
          <ol className="rm-guide-steps">{g.start.map((s) => <li key={s}>{s}</li>)}</ol>
        </section>

        <section className="rm-guide-card" aria-labelledby="g-colors">
          <h2 id="g-colors">{g.colorsTitle}</h2>
          <p>{g.colors.stages}</p>
          <ul className="rm-guide-key">
            {Object.entries(g.stageNames).map(([s, name]) => (
              <li key={s} data-stage={s}><span className="rm-gmark rm-guide-mark" aria-hidden>{STAGE_MARK[s]}</span>{name}</li>
            ))}
          </ul>
          <p>{g.colors.kinds}</p>
          <ul className="rm-guide-key">
            {['move', 'figure', 'verdict', 'outlet', 'rec', 'brief'].map((k) => <li key={k}><KindTag kind={k} label={t(`kind_${k}`)} /></li>)}
          </ul>
          <p>{g.colors.states}</p>
          <ul className="rm-guide-key">
            {Object.entries(g.stateNames).map(([s, name]) => {
              const Icon = STATE_ICON[s];
              return <li key={s}><span className="rm-state" data-state={s}><Icon size={11} aria-hidden />{name}</span></li>;
            })}
          </ul>
          <p>{g.colors.buttons}</p>
          <ul className="rm-guide-key" aria-hidden>
            <li><span className="btn btn-sm rm-btn-approve"><Check size={14} />{t('approve')}</span></li>
            <li><span className="btn btn-sm rm-btn-changes"><RotateCcw size={14} />{t('requestChanges')}</span></li>
            <li><span className="btn btn-sm rm-btn-danger"><X size={14} />{t('reject')}</span></li>
          </ul>
        </section>

        <section className="rm-guide-card" aria-labelledby="g-flow">
          <h2 id="g-flow">{g.flowTitle}</h2>
          <ol className="rm-guide-flow">
            {g.flow.map((f, i) => (
              <li key={f.name} data-stage={f.stage}>
                <div className="rm-guide-flow-head">
                  <span className="rm-guide-n tnum" aria-hidden>{i + 1}</span>
                  <h3>{f.name}</h3>
                  <a className="rm-guide-go" href={f.go ? buildHash('review', f.go) : buildHash('harbor')} aria-label={`${g.go}: ${f.name}`}>{g.go}<ArrowRight size={13} aria-hidden /></a>
                </div>
                <ul>{f.steps.map((s) => <li key={s}>{s}</li>)}</ul>
              </li>
            ))}
          </ol>
        </section>

        <section className="rm-guide-card" aria-labelledby="g-item">
          <h2 id="g-item">{g.itemTitle}</h2>
          <ol className="rm-guide-steps">{g.item.map((s) => <li key={s}>{s}</li>)}</ol>
        </section>

        <div className="rm-guide-two">
          <section className="rm-guide-card" aria-labelledby="g-keys">
            <h2 id="g-keys">{g.keysTitle}</h2>
            <dl className="rm-guide-keys">{g.keys.map(([k, d]) => <div key={k}><dt><kbd className="kbd">{k}</kbd></dt><dd>{d}</dd></div>)}</dl>
          </section>
          <section className="rm-guide-card" aria-labelledby="g-trouble">
            <h2 id="g-trouble">{g.troubleTitle}</h2>
            <dl className="rm-guide-trouble">{g.trouble.map(([k, d]) => <div key={k}><dt>{k}</dt><dd>{d}</dd></div>)}</dl>
          </section>
        </div>
      </div>
    </div>
  );
}
