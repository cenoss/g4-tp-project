import { useEffect } from 'react';
import { useI18n } from '../lib/i18n.jsx';
import { setActiveSection, useActiveSection } from '../lib/spy.js';
import { V1VerdictGrid, V1bRatingLedger, V2CompetitorMatrix, V3Timeline, V4AllianceMap } from '../charts/FrameworkViews.jsx';
import { V2bScoreboard } from '../charts/Scoreboard.jsx';
import { V0ValueNet } from '../charts/ValueNet.jsx';
import { C1UseTrust, C2TrafficMix, C3YouTube, C4AppRatings, c2Rows } from '../charts/FigureCharts.jsx';
import { useDash } from '../lib/dash.js';
import { HowVerdict } from './harbor/Transponder.jsx';
import { Disclaimer, Header, Tag } from '../components/ui.jsx';

export const ANALYTICS_SECTIONS = [['valuenet', 'secValueNet'], ['verdicts', 'secVerdicts'], ['rivals', 'secRivals'], ['timeline', 'secTimeline'], ['alliances', 'secAlliances'], ['figures', 'secFigures']];

/**
 * Warehouse, PRD §4.5: four framework views and three charts, in the order the frameworks are used (§4.3): evaluate rivals,
 * position, act. Sections: #/analytics/valuenet | verdicts | rivals | timeline | alliances | figures, and each visual is also
 * addressable by its ID (#/analytics/V0 … C3). The section in view marks its tab and its menu entry.
 */
export default function Analytics() {
  const { t } = useI18n();
  const { data } = useDash();
  const awaitingC2 = c2Rows(data).length === 0;
  const active = useActiveSection();

  useEffect(() => {
    const els = ANALYTICS_SECTIONS.map(([id]) => document.getElementById(id)).filter(Boolean);
    const ratios = new Map();
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) ratios.set(en.target.id, en.isIntersecting ? en.intersectionRatio : 0);
      const best = [...ratios.entries()].sort((a, b) => b[1] - a[1])[0];
      if (best && best[1] > 0) setActiveSection(best[0]);
    }, { rootMargin: '-96px 0px -55% 0px', threshold: [0, 0.1, 0.25, 0.5, 0.75, 1] });
    els.forEach((el) => io.observe(el));
    return () => { io.disconnect(); setActiveSection(null); };
  }, []);

  const section = (id, key, body) => (
    <section id={id} aria-labelledby={`sec-a-${id}`} className="scroll-mt-28 flex flex-col gap-4">
      <h2 id={`sec-a-${id}`} className="text-section text-ink">{t(key)}</h2>
      {body}
    </section>
  );

  return (
    <>
      <Header level={1} title={t('navAnalytics')} sub={t('analyticsShort')} desc={t('analyticsSub')} />

      <nav className="sec-nav no-print" aria-label={t('sectionsNav')}>
        <div className="tabs">
          {ANALYTICS_SECTIONS.map(([id, key]) => (
            <a key={id} className="tab" href={`#/analytics/${id}`} aria-current={active === id ? 'location' : undefined}>{t(key)}</a>
          ))}
        </div>
      </nav>

      {section('valuenet', 'secValueNet', <V0ValueNet />)}
      {section('verdicts', 'secVerdicts', <><V1VerdictGrid /><V1bRatingLedger /><HowVerdict /></>)}
      {section('rivals', 'secRivals', <><V2CompetitorMatrix /><V2bScoreboard /></>)}
      {section('timeline', 'secTimeline', <V3Timeline />)}
      {section('alliances', 'secAlliances', <V4AllianceMap />)}
      {section('figures', 'secFigures', (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <C1UseTrust />
            <C3YouTube />
            <C4AppRatings />
            <C2TrafficMix />
          </div>
          {awaitingC2 && (
            <section aria-labelledby="awaiting-title" className="flex flex-col gap-2">
              <h3 id="awaiting-title" className="text-card text-ink">{t('awaitingData')}</h3>
              <ul className="list-none m-0 p-0 text-meta text-ink-2 flex flex-col gap-1">
                <li className="flex flex-wrap items-center gap-2"><Tag variant="id">C2</Tag>{t('C2')} · <span className="text-muted">{t('c2Awaiting')}</span></li>
              </ul>
            </section>
          )}
        </>
      ))}

      <Disclaimer first>{t('outsideView')}</Disclaimer>
    </>
  );
}
